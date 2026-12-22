import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateLessonDto, UpdateLessonDto } from './dto/lms.dto';

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  /** Published lessons for a course, in display order — what an enrolled learner sees. */
  async listForCourse(courseId: string) {
    return this.prisma.lesson.findMany({
      where: { courseId, isPublished: true },
      orderBy: { order: 'asc' },
    });
  }

  /** Trainer/admin view — includes drafts. */
  async listAllForCourse(courseId: string) {
    return this.prisma.lesson.findMany({ where: { courseId }, orderBy: { order: 'asc' } });
  }

  async getOne(id: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id } });
    if (!lesson) throw new NotFoundException('Lesson not found');
    return lesson;
  }

  async create(dto: CreateLessonDto, actingUserId: string) {
    const lesson = await this.prisma.lesson.create({ data: { ...dto } });
    await this.audit.record({ userId: actingUserId, action: 'lesson.created', entityType: 'Lesson', entityId: lesson.id });
    return lesson;
  }

  async update(id: string, dto: UpdateLessonDto, actingUserId: string) {
    const lesson = await this.prisma.lesson.update({ where: { id }, data: dto });
    await this.audit.record({ userId: actingUserId, action: 'lesson.updated', entityType: 'Lesson', entityId: id });
    return lesson;
  }
}
