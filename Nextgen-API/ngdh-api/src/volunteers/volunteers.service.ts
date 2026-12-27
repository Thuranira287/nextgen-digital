import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateVolunteerApplicationDto, UpdateApplicationStatusDto } from './dto/volunteer.dto';

@Injectable()
export class VolunteersService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async create(dto: CreateVolunteerApplicationDto, ip?: string) {
    const application = await this.prisma.volunteerApplication.create({
      data: {
        fullName: dto.fullName,
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        role: dto.role,
        skills: dto.skills,
        availability: dto.availability,
      },
    });
    await this.audit.record({ action: 'volunteer.application.created', entityType: 'VolunteerApplication', entityId: application.id, ip });
    return { received: true, id: application.id };
  }

  async list(status?: string) {
    return this.prisma.volunteerApplication.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  findMyApplication(email: string) {
    return this.prisma.volunteerApplication.findFirst({
      where: { email: email.toLowerCase() },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        role: true,
        skills: true,
        availability: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async updateStatus(id: string, dto: UpdateApplicationStatusDto, actingUserId: string) {
    const application = await this.prisma.volunteerApplication.update({ where: { id }, data: { status: dto.status } });
    await this.audit.record({
      userId: actingUserId,
      action: 'volunteer.application.status_updated',
      entityType: 'VolunteerApplication',
      entityId: id,
      metadata: { status: dto.status },
    });
    return application;
  }
}
