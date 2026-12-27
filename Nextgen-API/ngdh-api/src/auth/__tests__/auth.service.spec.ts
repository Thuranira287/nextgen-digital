import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { BadRequestException, ConflictException, ForbiddenException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthService } from '../auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { EMAIL_PROVIDER } from '../../email/email.module';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let audit: any;
  let emailProvider: { send: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() },
      refreshToken: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
      emailVerificationToken: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), deleteMany: jest.fn(), delete: jest.fn() },
      staffInvitationToken: { findUnique: jest.fn(), create: jest.fn(), updateMany: jest.fn(), deleteMany: jest.fn() },
      $transaction: jest.fn((operations: any) => Array.isArray(operations) ? Promise.all(operations) : operations(prisma)),
    };
    audit = { record: jest.fn() };
    emailProvider = { send: jest.fn().mockResolvedValue(undefined) };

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
        { provide: EMAIL_PROVIDER, useValue: emailProvider },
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

    it('reports verification delivery failures instead of claiming registration succeeded', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'u1', ...data }));
      emailProvider.send.mockRejectedValue(new Error('Resend rejected the request'));

      await expect(
        service.register({ email: 'new@example.com', fullName: 'New User', password: 'Password123' }, {}),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'auth.email_verification.send_failed' }),
      );
    });
  });

  describe('login', () => {
    it('rejects invalid credentials with a generic message (no user-existence leak)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'ghost@example.com', password: 'whatever123' }, {}),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    describe('staff invitations', () => {
      it('sends an invitation link without setting an administrator password', async () => {
        prisma.user.findUnique.mockResolvedValue(null);
        prisma.user.create.mockResolvedValue({ id: 'staff-1', email: 'trainer@example.com' });
        prisma.staffInvitationToken.create.mockResolvedValue({});

        const result = await service.createStaffInvitation(
          { email: 'Trainer@Example.com', fullName: 'Trainer Name', role: Role.TRAINER },
          { userId: 'admin-1', role: Role.ADMINISTRATOR },
          {},
        );

        expect(result).toEqual({ invited: true, email: 'trainer@example.com', role: Role.TRAINER });
        expect(prisma.user.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ passwordHash: null, emailVerifiedAt: null, role: Role.TRAINER }),
          }),
        );
        expect(emailProvider.send).toHaveBeenCalledWith(
          expect.objectContaining({ to: 'trainer@example.com', html: expect.stringContaining('acceptInvite=') }),
        );
      });

      it('prevents an administrator from inviting another administrator', async () => {
        prisma.user.findUnique.mockResolvedValue(null);

        await expect(
          service.createStaffInvitation(
            { email: 'admin@example.com', fullName: 'New Admin', role: Role.ADMINISTRATOR },
            { userId: 'admin-1', role: Role.ADMINISTRATOR },
            {},
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.user.create).not.toHaveBeenCalled();
      });

      it('removes the pending account if its invitation email fails to send', async () => {
        prisma.user.findUnique.mockResolvedValue(null);
        prisma.user.create.mockResolvedValue({ id: 'staff-2', email: 'staff@example.com' });
        prisma.staffInvitationToken.create.mockResolvedValue({});
        emailProvider.send.mockRejectedValue(new Error('Provider unavailable'));

        await expect(
          service.createStaffInvitation(
            { email: 'staff@example.com', fullName: 'Staff User', role: Role.VOLUNTEER },
            { userId: 'admin-1', role: Role.ADMINISTRATOR },
            {},
          ),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
        expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'staff-2' } });
      });

      it('accepts a valid invitation once and sets a password and verified email', async () => {
        prisma.staffInvitationToken.findUnique.mockResolvedValue({
          id: 'invite-1',
          userId: 'staff-1',
          tokenHash: 'unused',
          expiresAt: new Date(Date.now() + 60_000),
          usedAt: null,
          user: { id: 'staff-1', email: 'staff@example.com', isActive: true },
        });
        prisma.staffInvitationToken.updateMany.mockResolvedValue({ count: 1 });
        prisma.user.update.mockResolvedValue({});

        const result = await service.acceptStaffInvitation({ token: 'a'.repeat(43), password: 'StrongPass123' }, {});

        expect(result).toEqual({ accepted: true, email: 'staff@example.com' });
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'staff-1' },
            data: expect.objectContaining({ emailVerifiedAt: expect.any(Date), passwordHash: expect.stringMatching(/^\$argon2id\$/) }),
          }),
        );
      });

      it('rejects a reused or expired invitation', async () => {
        prisma.staffInvitationToken.findUnique.mockResolvedValue({
          id: 'invite-1',
          userId: 'staff-1',
          expiresAt: new Date(Date.now() + 60_000),
          usedAt: new Date(),
          user: { id: 'staff-1', email: 'staff@example.com', isActive: true },
        });

        await expect(
          service.acceptStaffInvitation({ token: 'a'.repeat(43), password: 'StrongPass123' }, {}),
        ).rejects.toBeInstanceOf(BadRequestException);
      });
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

    it('refuses login until the email address has been verified', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1', email: 'user@example.com', role: 'STUDENT', passwordHash: hash,
        isActive: true, lockedUntil: null, failedLoginCount: 0, emailVerifiedAt: null,
      });

      await expect(
        service.login({ email: 'user@example.com', password: 'CorrectPassword123' }, {}),
      ).rejects.toThrow('Email address is not verified');
    });

    it('succeeds with correct credentials and resets the failure counter', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      prisma.user.findUnique.mockResolvedValue({
        id: 'u1', email: 'user@example.com', role: 'STUDENT', passwordHash: hash, isActive: true, lockedUntil: null, failedLoginCount: 2, emailVerifiedAt: new Date(),
      });
      prisma.user.update.mockResolvedValue({});
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login({ email: 'user@example.com', password: 'CorrectPassword123' }, {});

      if ('mfaRequired' in result) throw new Error('Test setup error: unexpected MFA challenge');

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { failedLoginCount: 0, lockedUntil: null } }),
      );
    });
  });

  describe('loginOrRegisterOAuth', () => {
    it('creates a brand-new, already-verified account for a first-time OAuth sign-in', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'u1', isActive: true, ...data }));
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.loginOrRegisterOAuth(
        { provider: 'google', providerId: 'g-123', email: 'New@Example.com', fullName: 'New User' },
        {},
      );

      expect(result.accessToken).toBe('signed.jwt.token');
      const createCall = prisma.user.create.mock.calls[0][0].data;
      expect(createCall.email).toBe('new@example.com'); // normalized to lowercase
      expect(createCall.googleId).toBe('g-123');
      expect(createCall.emailVerifiedAt).toBeInstanceOf(Date); // provider already verified it
      expect(createCall.passwordHash).toBeUndefined(); // OAuth-only account, no password
    });

    it('links the OAuth identity to an existing password-based account with the same email, rather than duplicating it', async () => {
      prisma.user.findFirst.mockResolvedValue(null); // no user with this googleId yet
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-1', email: 'user@example.com', isActive: true, role: 'STUDENT' });
      prisma.user.update.mockImplementation(({ data }: any) => Promise.resolve({ id: 'existing-1', email: 'user@example.com', isActive: true, role: 'STUDENT', ...data }));
      prisma.refreshToken.create.mockResolvedValue({});

      await service.loginOrRegisterOAuth({ provider: 'google', providerId: 'g-456', email: 'user@example.com', fullName: 'User' }, {});

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'existing-1' },
          data: expect.objectContaining({ googleId: 'g-456' }),
        }),
      );
      expect(prisma.user.create).not.toHaveBeenCalled(); // no duplicate account
    });

    it('logs in directly when this OAuth identity has been seen before', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u1', email: 'user@example.com', isActive: true, role: 'STUDENT' });
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.loginOrRegisterOAuth({ provider: 'microsoft', providerId: 'm-789', email: 'user@example.com', fullName: 'User' }, {});

      expect(result.accessToken).toBe('signed.jwt.token');
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('refuses OAuth login for a deactivated account', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'u1', email: 'user@example.com', isActive: false, role: 'STUDENT' });
      await expect(
        service.loginOrRegisterOAuth({ provider: 'google', providerId: 'g-1', email: 'user@example.com', fullName: 'User' }, {}),
      ).rejects.toThrow(/deactivated/);
    });
  });

  describe('refresh token rotation', () => {    it('revokes the entire token family when a revoked (reused) token is presented — theft detection', async () => {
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
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'user@example.com', role: 'STUDENT', isActive: true, emailVerifiedAt: new Date() });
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
