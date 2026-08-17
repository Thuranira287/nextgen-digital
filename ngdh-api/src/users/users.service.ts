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

  async updateRole(targetUserId: string, role: Role, actingAdminId: string) {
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
}
