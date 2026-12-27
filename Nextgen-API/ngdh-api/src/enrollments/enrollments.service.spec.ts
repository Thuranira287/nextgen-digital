import { ConflictException } from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';

describe('EnrollmentsService', () => {
  const prisma = {
    course: { findUnique: jest.fn() },
    cohort: { findUnique: jest.fn() },
    enrollment: {
      findFirst: jest.fn(),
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
});
