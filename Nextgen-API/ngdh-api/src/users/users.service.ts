import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Role } from '@prisma/client';

// Fields that are safe to ever return over the API. passwordHash and
// failedLoginCount are deliberately excluded at the query level, not just
// filtered after the fact, so a future refactor can't accidentally leak them.
const SAFE_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  avatarUrl: true,
  role: true,
  isActive: true,
  archivedAt: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: SAFE_USER_SELECT });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async list(page = 1, pageSize = 25) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({ select: SAFE_USER_SELECT, skip, take: pageSize, orderBy: { createdAt: 'desc' } }),
      this.prisma.user.count(),
    ]);
    return { items, total, page, pageSize };
  }

  async updateRole(targetUserId: string, role: Role, actingAdminId: string) {
    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, isActive: true },
    });
    if (!existing) throw new NotFoundException('User not found');
    if (existing.role === Role.SUPER_ADMIN && role !== Role.SUPER_ADMIN && existing.isActive) {
      await this.assertAnotherActiveSuperAdminRemains(targetUserId);
    }

    const user = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { role },
      select: SAFE_USER_SELECT,
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'user.role.changed',
      entityType: 'User',
      entityId: targetUserId,
      metadata: { newRole: role },
    });
    return user;
  }

  async deactivate(targetUserId: string, actingAdminId: string, actingAdminRole: string) {
    if (targetUserId === actingAdminId) {
      throw new ConflictException('You cannot deactivate your own account');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, isActive: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (target.role === Role.SUPER_ADMIN) {
      if (actingAdminRole !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Only a super administrator can deactivate another super administrator');
      }
      if (target.isActive) await this.assertAnotherActiveSuperAdminRemains(targetUserId);
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: false },
        select: SAFE_USER_SELECT,
      });
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return updated;
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'user.deactivated',
      entityType: 'User',
      entityId: targetUserId,
    });
    return user;
  }

  async archive(targetUserId: string, actingAdminId: string, actingAdminRole: string) {
    if (targetUserId === actingAdminId) {
      throw new ConflictException('You cannot archive your own account');
    }
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, role: true, isActive: true, archivedAt: true },
    });
    if (!target) throw new NotFoundException('User not found');
    if (target.archivedAt) return this.findById(targetUserId);
    if (target.role === Role.SUPER_ADMIN) {
      if (actingAdminRole !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Only a super administrator can archive another super administrator');
      }
      if (target.isActive) await this.assertAnotherActiveSuperAdminRemains(targetUserId);
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const archived = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: false, archivedAt: new Date() },
        select: SAFE_USER_SELECT,
      });
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return archived;
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'user.archived',
      entityType: 'User',
      entityId: targetUserId,
    });
    return user;
  }

  private async assertAnotherActiveSuperAdminRemains(targetUserId: string) {
    const remaining = await this.prisma.user.count({
      where: { id: { not: targetUserId }, role: Role.SUPER_ADMIN, isActive: true },
    });
    if (remaining === 0) {
      throw new ConflictException('The last active super administrator cannot be removed or deactivated');
    }
  }

  /**
   * Self-service data export (a GDPR/privacy-by-design expectation): every
   * piece of personal data this account owns, as a single JSON document the
   * user can download. Deliberately excludes other users' data and internal
   * fields like passwordHash or mfaSecretEncrypted.
   */
  async exportMyData(userId: string) {
    const [profile, enrollments, certificates, donations, auditLogs] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: SAFE_USER_SELECT }),
      this.prisma.enrollment.findMany({ where: { userId }, include: { course: true, cohort: true } }),
      this.prisma.certificate.findMany({ where: { userId } }),
      this.prisma.donation.findMany({ where: { donorId: userId } }),
      this.prisma.auditLog.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 500 }),
    ]);

    await this.audit.record({ userId, action: 'user.data_exported' });

    return {
      exportedAt: new Date().toISOString(),
      profile,
      enrollments,
      certificates,
      donations,
      recentActivity: auditLogs,
    };
  }

  /**
   * Self-service account deletion. Implemented as anonymization rather than
   * a hard row delete: financial records (donations, receipts) and the
   * audit trail have independent legal/accounting retention requirements
   * that outlive an individual's account, and certificates a user earned
   * should remain independently verifiable by employers even after the
   * account is closed. What actually happens: personal identifiers are
   * scrubbed, the account is deactivated and delinked from login, and
   * everything that must reference *a* user for integrity (donations,
   * certificates) keeps pointing at the now-anonymized row rather than
   * being deleted out from under a foreign key.
   */
  async deleteMyAccount(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.SUPER_ADMIN && user.isActive) {
      await this.assertAnotherActiveSuperAdminRemains(userId);
    }

    const anonymizedEmail = `deleted-${userId}@anonymized.invalid`;
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          email: anonymizedEmail,
          fullName: 'Deleted User',
          phone: null,
          passwordHash: null,
          isActive: false,
          archivedAt: new Date(),
          mfaEnabled: false,
          mfaSecretEncrypted: null,
          mfaRecoveryCodesHashed: [],
          googleId: null,
          microsoftId: null,
        },
      });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.webAuthnCredential.deleteMany({ where: { userId } });
    });
    await this.audit.record({ userId, action: 'user.account_deleted' });

    return { deleted: true };
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl }, select: SAFE_USER_SELECT });
    await this.audit.record({ userId, action: 'user.avatar_updated' });
    return user;
  }
}
