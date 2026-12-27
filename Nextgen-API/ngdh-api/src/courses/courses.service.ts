import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateCourseDto, UpdateCourseDto } from './dto/course.dto';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  /** Public catalogue — published courses only. */
  async listPublished() {
    return this.prisma.course.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      include: { cohorts: { where: { endDate: { gte: new Date() } }, orderBy: { startDate: 'asc' } } },
    });
  }

  async getBySlug(slug: string) {
    const course = await this.prisma.course.findUnique({
      where: { slug },
      include: { cohorts: true },
    });
    if (!course || !course.isPublished) throw new NotFoundException('Course not found');
    return course;
  }

  /** Admin/trainer view — includes unpublished drafts. */
  async listAll() {
    return this.prisma.course.findMany({
      orderBy: { createdAt: 'desc' },
      include: { trainers: { select: { id: true, fullName: true, email: true } } },
    });
  }

  listAssigned(trainerId: string) {
    return this.prisma.course.findMany({
      where: { trainers: { some: { id: trainerId } } },
      orderBy: { title: 'asc' },
      include: {
        enrollments: {
          where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
          orderBy: { enrolledAt: 'desc' },
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            certificate: { select: { id: true, status: true, verificationCode: true } },
          },
        },
      },
    });
  }

  async listTrainers() {
    return this.prisma.user.findMany({
      where: { role: Role.TRAINER, isActive: true },
      select: { id: true, fullName: true, email: true },
      orderBy: { fullName: 'asc' },
    });
  }

  async setTrainers(courseId: string, trainerIds: string[], actingUserId: string) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) throw new NotFoundException('Course not found');
    const validTrainers = await this.prisma.user.findMany({
      where: { id: { in: trainerIds }, role: Role.TRAINER, isActive: true },
      select: { id: true },
    });
    if (validTrainers.length !== trainerIds.length) {
      throw new BadRequestException('Every assigned user must be an active trainer');
    }

    const updated = await this.prisma.course.update({
      where: { id: courseId },
      data: { trainers: { set: trainerIds.map((id) => ({ id })) } },
      include: { trainers: { select: { id: true, fullName: true, email: true } } },
    });
    await this.audit.record({
      userId: actingUserId,
      action: 'course.trainers.assigned',
      entityType: 'Course',
      entityId: courseId,
      metadata: { trainerIds },
    });
    return updated;
  }

  async create(dto: CreateCourseDto, actingUserId: string) {
    const course = await this.prisma.course.create({ data: { ...dto } });
    await this.audit.record({
      userId: actingUserId,
      action: 'course.created',
      entityType: 'Course',
      entityId: course.id,
    });
    return course;
  }

  async update(id: string, dto: UpdateCourseDto, actingUserId: string) {
    const course = await this.prisma.course.update({ where: { id }, data: dto });
    await this.audit.record({
      userId: actingUserId,
      action: 'course.updated',
      entityType: 'Course',
      entityId: course.id,
      metadata: dto as Record<string, unknown>,
    });
    return course;
  }
}
