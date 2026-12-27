import { BadRequestException } from '@nestjs/common';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const prisma = {
    event: {
      findMany: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const audit = { record: jest.fn() };
  const service = new EventsService(prisma as any, audit as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('only lists published events starting now or later, in chronological order', async () => {
    await service.listUpcoming();

    expect(prisma.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isPublished: true,
          startsAt: expect.objectContaining({ gte: expect.any(Date) }),
        }),
        orderBy: { startsAt: 'asc' },
      }),
    );
  });

  it('rejects events whose end time precedes their start time', async () => {
    await expect(
      service.create(
        {
          title: 'Workshop',
          description: 'A practical workshop for learners',
          category: 'Workshop',
          startsAt: '2026-09-10T12:00:00.000Z',
          endsAt: '2026-09-10T11:00:00.000Z',
        },
        'admin-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.event.create).not.toHaveBeenCalled();
  });
});
