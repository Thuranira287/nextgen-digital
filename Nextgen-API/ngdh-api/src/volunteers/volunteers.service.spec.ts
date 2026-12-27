import { VolunteersService } from './volunteers.service';

describe('VolunteersService account application', () => {
  const prisma = { volunteerApplication: { findFirst: jest.fn() } };
  const service = new VolunteersService(prisma as any, {} as any);

  beforeEach(() => jest.clearAllMocks());

  it('looks up only the signed-in volunteer email and returns dashboard-safe fields', async () => {
    await service.findMyApplication('VOLUNTEER@EXAMPLE.COM');

    expect(prisma.volunteerApplication.findFirst).toHaveBeenCalledWith({
      where: { email: 'volunteer@example.com' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fullName: true,
        role: true,
        skills: true,
        availability: true,
        status: true,
        createdAt: true,
      },
    });
  });
});
