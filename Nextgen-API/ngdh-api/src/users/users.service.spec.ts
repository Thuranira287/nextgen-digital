import { ConflictException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';

describe('UsersService account controls', () => {
  let service: UsersService;
  let prisma: any;
  let tx: any;
  let audit: { record: jest.Mock };

  beforeEach(() => {
    tx = {
      user: { update: jest.fn() },
      refreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      webAuthnCredential: { deleteMany: jest.fn() },
    };
    prisma = {
      user: { findUnique: jest.fn(), update: jest.fn(), count: jest.fn() },
      $transaction: jest.fn((callback: (transaction: any) => unknown) => callback(tx)),
    };
    audit = { record: jest.fn() };
    service = new UsersService(prisma, audit as any);
  });

  it('archives an account, revokes sessions, and retains linked user data', async () => {
    const target = {
      id: 'user-2',
      role: Role.STUDENT,
      isActive: true,
      archivedAt: null,
    };
    prisma.user.findUnique.mockResolvedValue(target);
    tx.user.update.mockImplementation(async ({ data }: any) => ({
      ...target,
      ...data,
    }));

    const result = await service.archive('user-2', 'admin-1', Role.SUPER_ADMIN);

    expect(result.isActive).toBe(false);
    expect(result.archivedAt).toBeInstanceOf(Date);
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ isActive: false, archivedAt: expect.any(Date) }),
    }));
    expect(tx.user.update.mock.calls[0][0].data).not.toHaveProperty('email');
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'user.archived' }));
  });

  it('prevents deactivating the last active super administrator', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      role: Role.SUPER_ADMIN,
      isActive: true,
    });
    prisma.user.count.mockResolvedValue(0);

    await expect(service.deactivate('admin-1', 'admin-2', Role.SUPER_ADMIN))
      .rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('deactivates an account and revokes its active refresh tokens', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-2',
      role: Role.STUDENT,
      isActive: true,
    });
    tx.user.update.mockResolvedValue({
      id: 'user-2',
      role: Role.STUDENT,
      isActive: false,
    });

    await service.deactivate('user-2', 'admin-1', Role.SUPER_ADMIN);

    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'user-2' },
      data: { isActive: false },
    }));
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-2', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
