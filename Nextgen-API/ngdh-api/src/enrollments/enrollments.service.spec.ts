import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';

describe('EnrollmentsService', () => {
  const prisma = {
    course: { findUnique: jest.fn() },
    cohort: { findUnique: jest.fn() },
    enrollment: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };
  const audit = { record: jest.fn() };
  const certificates = { issueForEnrollment: jest.fn() };
  const service = new EnrollmentsService(prisma as any, audit as any, certificates as any);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1', isPublished: true });
    prisma.enrollment.findFirst.mockResolvedValue(null);
  });

  it('reactivates a withdrawn enrollment instead of creating a duplicate', async () => {
    prisma.enrollment.findFirst.mockResolvedValue({
      id: 'enrollment-1',
      status: 'WITHDRAWN',
      enrolledAt: new Date('2026-01-01'),
    });
    prisma.enrollment.update.mockResolvedValue({ id: 'enrollment-1', status: 'ACTIVE' });

    await service.enroll('user-1', 'course-1', undefined);

    expect(prisma.enrollment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'enrollment-1' },
        data: expect.objectContaining({ status: 'ACTIVE', progressPct: 0, completedAt: null }),
      }),
    );
    expect(prisma.enrollment.create).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'enrollment.reactivated' }));
  });

  it('rejects duplicate active enrollments', async () => {
    prisma.enrollment.findFirst.mockResolvedValue({ id: 'enrollment-1', status: 'ACTIVE' });

    await expect(service.enroll('user-1', 'course-1', undefined)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.enrollment.create).not.toHaveBeenCalled();
  });

  it('does not automatically issue a certificate when progress reaches 100%', async () => {
    prisma.enrollment.findUnique.mockResolvedValue({
      id: 'enrollment-1',
      status: 'ACTIVE',
      course: { trainers: [{ id: 'trainer-1' }] },
    });
    prisma.enrollment.update.mockResolvedValue({ id: 'enrollment-1', status: 'COMPLETED' });

    await service.updateProgress('enrollment-1', 100, 'trainer-1', 'TRAINER');

    expect(certificates.issueForEnrollment).not.toHaveBeenCalled();
  });

  it('prevents trainers from changing progress for courses they do not teach', async () => {
    prisma.enrollment.findUnique.mockResolvedValue({
      id: 'enrollment-1',
      status: 'ACTIVE',
      course: { trainers: [{ id: 'another-trainer' }] },
    });

    await expect(service.updateProgress('enrollment-1', 50, 'trainer-1', 'TRAINER')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.enrollment.update).not.toHaveBeenCalled();
  });

  it('allows only the assigned trainer to request a certificate for a completed learner', async () => {
    prisma.enrollment.findUnique.mockResolvedValue({
      id: 'enrollment-1',
      status: 'COMPLETED',
      progressPct: 100,
      course: { trainers: [{ id: 'trainer-1' }] },
    });
    certificates.issueForEnrollment.mockResolvedValue({ id: 'certificate-1', status: 'PENDING_APPROVAL' });

    await service.requestCertificate('enrollment-1', 'trainer-1');

    expect(certificates.issueForEnrollment).toHaveBeenCalledWith('enrollment-1', 'trainer-1');
  });

  it('rejects certificate requests before course completion', async () => {
    prisma.enrollment.findUnique.mockResolvedValue({
      id: 'enrollment-1',
      status: 'ACTIVE',
      progressPct: 75,
      course: { trainers: [{ id: 'trainer-1' }] },
    });

    await expect(service.requestCertificate('enrollment-1', 'trainer-1')).rejects.toBeInstanceOf(BadRequestException);
    expect(certificates.issueForEnrollment).not.toHaveBeenCalled();
  });
});
