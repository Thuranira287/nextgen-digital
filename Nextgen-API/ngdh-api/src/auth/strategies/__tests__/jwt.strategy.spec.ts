import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';
import { JwtPayload, JwtStrategy } from '../jwt.strategy';

describe('JwtStrategy', () => {
  const config = { getOrThrow: jest.fn().mockReturnValue('test-secret') };
  let prisma: { user: { findUnique: jest.Mock } };
  let strategy: JwtStrategy;

  beforeEach(() => {
    prisma = { user: { findUnique: jest.fn() } };
    strategy = new JwtStrategy(config as unknown as ConfigService, prisma as unknown as PrismaService);
  });

  it('uses the current active database role rather than a stale token role', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
      isActive: true,
    });

    await expect(strategy.validate({
      sub: 'user-1',
      email: 'admin@example.com',
      role: 'STUDENT',
      type: 'access',
    } as JwtPayload)).resolves.toEqual({
      userId: 'user-1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
    });
  });

  it('rejects access tokens belonging to deactivated accounts', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com',
      role: 'STUDENT',
      isActive: false,
    });

    await expect(strategy.validate({
      sub: 'user-1',
      email: 'user@example.com',
      role: 'STUDENT',
      type: 'access',
    } as JwtPayload)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
