import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateContactMessageDto, UpdateContactStatusDto } from './dto/contact.dto';

@Injectable()
export class ContactService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async create(dto: CreateContactMessageDto, ip?: string) {
    const message = await this.prisma.contactMessage.create({
      data: { name: dto.name, email: dto.email.toLowerCase(), subject: dto.subject, message: dto.message },
    });
    await this.audit.record({ action: 'contact.message.created', entityType: 'ContactMessage', entityId: message.id, ip });
    return { received: true, id: message.id };
  }

  async list(status?: string) {
    return this.prisma.contactMessage.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: string, dto: UpdateContactStatusDto, actingUserId: string) {
    const message = await this.prisma.contactMessage.update({ where: { id }, data: { status: dto.status } });
    await this.audit.record({
      userId: actingUserId,
      action: 'contact.message.status_updated',
      entityType: 'ContactMessage',
      entityId: id,
      metadata: { status: dto.status },
    });
    return message;
  }
}
