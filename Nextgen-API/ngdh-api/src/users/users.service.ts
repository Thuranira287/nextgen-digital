import { Injectable, NotFoundException } from '@nestjs/common';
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

  async updateRole(targetUserId: string, role: Role, actingAdminId: string) {    const user = await this.prisma.user.update({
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

  async deactivate(targetUserId: string, actingAdminId: string) {
    const user = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { isActive: false },
      select: SAFE_USER_SELECT,
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'user.deactivated',
      entityType: 'User',
      entityId: targetUserId,
    });
    return user;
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
  async deleteMyAccount(userId: string) {    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const anonymizedEmail = `deleted-${userId}@anonymized.invalid`;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        email: anonymizedEmail,
        fullName: 'Deleted User',
        phone: null,
        passwordHash: null,
        isActive: false,
        mfaEnabled: false,
        mfaSecretEncrypted: null,
        mfaRecoveryCodesHashed: [],
        googleId: null,
        microsoftId: null,
      },
    });
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record({ userId, action: 'user.account_deleted' });

    return { deleted: true };
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl }, select: SAFE_USER_SELECT });
    await this.audit.record({ userId, action: 'user.avatar_updated' });
    return user;
  }
}
