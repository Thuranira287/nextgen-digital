import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CertificatesService } from '../certificates/certificates.service';

@Injectable()
export class EnrollmentsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private certificates: CertificatesService,
  ) {}

  async enroll(userId: string, courseId: string, cohortId: string | undefined) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course || !course.isPublished) throw new NotFoundException('Course not found');

    const existing = await this.prisma.enrollment.findFirst({
      where: { userId, courseId },
      orderBy: { enrolledAt: 'desc' },
    });
    if (existing && existing.status !== 'WITHDRAWN') {
      throw new ConflictException(
        existing.status === 'COMPLETED' ? 'You have already completed this course' : 'You are already enrolled in this course',
      );
    }

    if (cohortId) {
      const cohort = await this.prisma.cohort.findUnique({ where: { id: cohortId } });
      if (!cohort || cohort.courseId !== courseId) throw new BadRequestException('Invalid cohort for this course');

      const seatsTaken = await this.prisma.enrollment.count({
        where: { cohortId, status: { in: ['PENDING', 'ACTIVE'] } },
      });
      if (seatsTaken >= cohort.capacity) throw new BadRequestException('This cohort is full');
    }

    const enrollment = existing
      ? await this.prisma.enrollment.update({
          where: { id: existing.id },
          data: { cohortId: cohortId ?? null, status: 'ACTIVE', progressPct: 0, completedAt: null, enrolledAt: new Date() },
        })
      : await this.prisma.enrollment.create({
          data: { userId, courseId, cohortId, status: 'ACTIVE' },
        });

    await this.audit.record({
      userId,
      action: existing ? 'enrollment.reactivated' : 'enrollment.created',
      entityType: 'Enrollment',
      entityId: enrollment.id,
    });

    return enrollment;
  }

  async myEnrollments(userId: string) {
    return this.prisma.enrollment.findMany({
      where: { userId },
      include: { course: true, cohort: true, certificate: true },
      orderBy: { enrolledAt: 'desc' },
    });
  }

  async updateProgress(enrollmentId: string, progressPct: number, actingUserId: string, actingRole: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: { include: { trainers: { select: { id: true } } } } },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (actingRole === 'TRAINER' && !enrollment.course.trainers.some((trainer) => trainer.id === actingUserId)) {
      throw new ForbiddenException('You can only manage learners in your assigned courses');
    }

    const data: { progressPct: number; status?: 'COMPLETED'; completedAt?: Date } = { progressPct };
    if (progressPct >= 100) {
      data.status = 'COMPLETED';
      data.completedAt = new Date();
    }

    const updated = await this.prisma.enrollment.update({ where: { id: enrollmentId }, data });

    await this.audit.record({
      userId: actingUserId,
      action: 'enrollment.progress_updated',
      entityType: 'Enrollment',
      entityId: enrollmentId,
      metadata: { progressPct },
    });

    return updated;
  }

  async requestCertificate(enrollmentId: string, trainerId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: { include: { trainers: { select: { id: true } } } } },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (!enrollment.course.trainers.some((trainer) => trainer.id === trainerId)) {
      throw new ForbiddenException('You can only request certificates for your assigned courses');
    }
    if (enrollment.status !== 'COMPLETED' || enrollment.progressPct < 100) {
      throw new BadRequestException('The learner must complete the course before a certificate can be requested');
    }
    return this.certificates.issueForEnrollment(enrollmentId, trainerId);
  }

  async withdraw(enrollmentId: string, userId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.userId !== userId) throw new ForbiddenException('You can only withdraw your own enrollment');

    const updated = await this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: 'WITHDRAWN' },
    });
    await this.audit.record({ userId, action: 'enrollment.withdrawn', entityType: 'Enrollment', entityId: enrollmentId });
    return updated;
  }
}
