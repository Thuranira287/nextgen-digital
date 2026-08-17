import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from '../auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let audit: any;

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      refreshToken: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    };
    audit = { record: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') },
        },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              const values: Record<string, string> = {
                MAX_FAILED_LOGINS: '5',
                LOCKOUT_MINUTES: '15',
                JWT_ACCESS_TTL: '15m',
                JWT_REFRESH_TTL: '30d',
              };
              return values[key];
            },
            getOrThrow: (key: string) => 'test-secret',
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('rejects duplicate emails without revealing which field failed', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });
      await expect(
        service.register({ email: 'taken@example.com', fullName: 'A', password: 'Password123' }, {}),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('hashes the password with argon2id before storing — never stores plaintext', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'u1', ...data }));
      prisma.refreshToken.create.mockResolvedValue({});

      await service.register({ email: 'new@example.com', fullName: 'New User', password: 'Password123' }, {});

      const createCall = prisma.user.create.mock.calls[0][0];
      expect(createCall.data.passwordHash).not.toBe('Password123');
      expect(createCall.data.passwordHash.startsWith('$argon2id$')).toBe(true);
      // Confirm the stored hash actually verifies against the original password
      const valid = await argon2.verify(createCall.data.passwordHash, 'Password123');
      expect(valid).toBe(true);
    });
  });

  describe('login', () => {
    it('rejects invalid credentials with a generic message (no user-existence leak)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'ghost@example.com', password: 'whatever123' }, {}),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('locks the account after the configured number of failed attempts', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      const user = { id: 'u1', email: 'user@example.com', passwordHash: hash, isActive: true, lockedUntil: null, failedLoginCount: 4 };
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.user.update.mockResolvedValue({ ...user, failedLoginCount: 5 });

      await expect(
        service.login({ email: 'user@example.com', password: 'WrongPassword' }, {}),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      // 5th failure should trigger a lockout update
      const lockCall = prisma.user.update.mock.calls.find((c: any) => c[0].data.lockedUntil);
      expect(lockCall).toBeDefined();
    });

    it('refuses login while locked, even with the correct password', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      const futureLock = new Date(Date.now() + 60_000);
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1', email: 'user@example.com', passwordHash: hash, isActive: true, lockedUntil: futureLock, failedLoginCount: 5,
      });

      await expect(
        service.login({ email: 'user@example.com', password: 'CorrectPassword123' }, {}),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('succeeds with correct credentials and resets the failure counter', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1', email: 'user@example.com', role: 'STUDENT', passwordHash: hash, isActive: true, lockedUntil: null, failedLoginCount: 2,
      });
      prisma.user.update.mockResolvedValue({});
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login({ email: 'user@example.com', password: 'CorrectPassword123' }, {});

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { failedLoginCount: 0, lockedUntil: null } }),
      );
    });
  });

  describe('refresh token rotation', () => {
    it('revokes the entire token family when a revoked (reused) token is presented — theft detection', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 't1', userId: 'u1', family: 'fam-1', revokedAt: new Date(), expiresAt: new Date(Date.now() + 1000),
      });

      await expect(service.refresh('some-raw-token', {})).rejects.toBeInstanceOf(UnauthorizedException);

      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { family: 'fam-1', revokedAt: null } }),
      );
    });

    it('rotates successfully for a valid, unused token', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 't1', userId: 'u1', family: 'fam-1', revokedAt: null, expiresAt: new Date(Date.now() + 1000),
      });
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'user@example.com', role: 'STUDENT', isActive: true });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.refresh('valid-raw-token', {});
      expect(result.accessToken).toBe('signed.jwt.token');
      expect(prisma.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 't1' }, data: { revokedAt: expect.any(Date) } }),
      );
    });
  });
});
