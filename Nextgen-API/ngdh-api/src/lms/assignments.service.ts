import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateAssignmentDto, GradeSubmissionDto, SubmitAssignmentDto } from './dto/lms.dto';

@Injectable()
export class AssignmentsService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async listForLesson(lessonId: string) {
    return this.prisma.assignment.findMany({ where: { lessonId }, orderBy: { createdAt: 'asc' } });
  }

  async create(dto: CreateAssignmentDto, actingUserId: string) {
    const assignment = await this.prisma.assignment.create({
      data: { ...dto, dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined },
    });
    await this.audit.record({ userId: actingUserId, action: 'assignment.created', entityType: 'Assignment', entityId: assignment.id });
    return assignment;
  }

  /** A learner's own submission, if any — used to pre-fill "edit my submission" on the frontend. */
  async mySubmission(assignmentId: string, userId: string) {
    return this.prisma.assignmentSubmission.findUnique({ where: { assignmentId_userId: { assignmentId, userId } } });
  }

  /**
   * Submitting again before grading overwrites the previous attempt — once
   * graded, a resubmission is blocked so a learner can't quietly replace
   * work a trainer has already scored without the trainer's knowledge.
   */
  async submit(assignmentId: string, userId: string, dto: SubmitAssignmentDto) {
    if (!dto.contentText && !dto.fileUrl) {
      throw new BadRequestException('Provide either text content or a file URL');
    }
    const existing = await this.prisma.assignmentSubmission.findUnique({ where: { assignmentId_userId: { assignmentId, userId } } });
    if (existing && existing.status === 'GRADED') {
      throw new BadRequestException('This assignment has already been graded — contact your trainer if you need to resubmit');
    }

    const submission = await this.prisma.assignmentSubmission.upsert({
      where: { assignmentId_userId: { assignmentId, userId } },
      update: { contentText: dto.contentText, fileUrl: dto.fileUrl, status: 'SUBMITTED', submittedAt: new Date() },
      create: { assignmentId, userId, contentText: dto.contentText, fileUrl: dto.fileUrl },
    });

    await this.audit.record({ userId, action: 'assignment.submitted', entityType: 'AssignmentSubmission', entityId: submission.id });
    return submission;
  }

  async listSubmissions(assignmentId: string) {
    return this.prisma.assignmentSubmission.findMany({
      where: { assignmentId },
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async grade(submissionId: string, dto: GradeSubmissionDto, actingUserId: string) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: { assignment: true },
    });
    if (!submission) throw new NotFoundException('Submission not found');
    if (dto.score > submission.assignment.maxScore) {
      throw new BadRequestException(`Score cannot exceed this assignment's maximum of ${submission.assignment.maxScore}`);
    }

    const updated = await this.prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: { score: dto.score, feedback: dto.feedback, status: dto.status, gradedAt: new Date(), gradedByUserId: actingUserId },
    });
    await this.audit.record({ userId: actingUserId, action: 'assignment.graded', entityType: 'AssignmentSubmission', entityId: submissionId, metadata: { score: dto.score } });
    return updated;
  }
}
