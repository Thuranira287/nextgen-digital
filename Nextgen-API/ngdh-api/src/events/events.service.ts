import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateEventDto, UpdateEventDto } from './dto/event.dto';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  listUpcoming() {
    return this.prisma.event.findMany({
      where: { isPublished: true, startsAt: { gte: new Date() } },
      orderBy: { startsAt: 'asc' },
    });
  }

  listAll() {
    return this.prisma.event.findMany({ orderBy: { startsAt: 'asc' } });
  }

  async create(dto: CreateEventDto, actingUserId: string) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (endsAt && endsAt < startsAt) throw new BadRequestException('Event end must be after its start');
    const event = await this.prisma.event.create({
      data: {
        ...dto,
        startsAt,
        endsAt,
      },
    });
    await this.audit.record({
      userId: actingUserId,
      action: 'event.created',
      entityType: 'Event',
      entityId: event.id,
    });
    return event;
  }

  async update(id: string, dto: UpdateEventDto, actingUserId: string) {
    const existing = await this.prisma.event.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Event not found');
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : existing.startsAt;
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : existing.endsAt;
    if (endsAt && endsAt < startsAt) throw new BadRequestException('Event end must be after its start');
    const event = await this.prisma.event.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.startsAt ? { startsAt } : {}),
        ...(dto.endsAt ? { endsAt } : {}),
      },
    });
    await this.audit.record({
      userId: actingUserId,
      action: 'event.updated',
      entityType: 'Event',
      entityId: event.id,
      metadata: dto as Record<string, unknown>,
    });
    return event;
  }
}
