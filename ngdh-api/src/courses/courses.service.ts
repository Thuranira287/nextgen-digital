import { Injectable, NotFoundException } from '@nestjs/common';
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
    return this.prisma.course.findMany({ orderBy: { createdAt: 'desc' } });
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
