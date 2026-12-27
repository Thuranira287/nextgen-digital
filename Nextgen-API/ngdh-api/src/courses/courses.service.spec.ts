import { BadRequestException } from '@nestjs/common';
import { CoursesService } from './courses.service';

describe('CoursesService trainer assignments', () => {
  const prisma = {
    course: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    user: { findMany: jest.fn() },
  };
  const audit = { record: jest.fn() };
  const service = new CoursesService(prisma as any, audit as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('only assigns active trainer accounts to an existing course', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1' });
    prisma.user.findMany.mockResolvedValue([{ id: 'trainer-1' }]);
    prisma.course.update.mockResolvedValue({ id: 'course-1', trainers: [{ id: 'trainer-1' }] });

    await service.setTrainers('course-1', ['trainer-1'], 'admin-1');

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['trainer-1'] }, role: 'TRAINER', isActive: true },
      }),
    );
    expect(prisma.course.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { trainers: { set: [{ id: 'trainer-1' }] } },
      }),
    );
  });

  it('rejects assignments containing a non-trainer or inactive account', async () => {
    prisma.course.findUnique.mockResolvedValue({ id: 'course-1' });
    prisma.user.findMany.mockResolvedValue([]);

    await expect(service.setTrainers('course-1', ['user-1'], 'admin-1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.course.update).not.toHaveBeenCalled();
  });

  it('returns only courses assigned to the requesting trainer', async () => {
    prisma.course.findMany.mockResolvedValue([]);

    await service.listAssigned('trainer-1');

    expect(prisma.course.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { trainers: { some: { id: 'trainer-1' } } } }),
    );
  });
});
