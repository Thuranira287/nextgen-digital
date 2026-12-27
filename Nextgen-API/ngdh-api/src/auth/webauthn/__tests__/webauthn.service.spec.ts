import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { WebAuthnService } from '../webauthn.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../../audit/audit.service';

jest.mock('@simplewebauthn/server', () => ({
  generateRegistrationOptions: jest.fn().mockResolvedValue({ challenge: 'reg-challenge-abc', rp: {}, user: {} }),
  verifyRegistrationResponse: jest.fn(),
  generateAuthenticationOptions: jest.fn().mockResolvedValue({ challenge: 'auth-challenge-xyz' }),
  verifyAuthenticationResponse: jest.fn(),
}));

const { verifyRegistrationResponse, verifyAuthenticationResponse } = jest.requireMock('@simplewebauthn/server');

describe('WebAuthnService', () => {
  let service: WebAuthnService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      webAuthnCredential: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
      webAuthnChallenge: { upsert: jest.fn(), findUnique: jest.fn(), delete: jest.fn() },
      user: { findUnique: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        WebAuthnService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: ConfigService, useValue: { get: (k: string) => ({ WEBAUTHN_RP_ID: 'example.com', WEBAUTHN_ORIGIN: 'https://example.com' } as any)[k] } },
      ],
    }).compile();
    service = moduleRef.get(WebAuthnService);
    jest.clearAllMocks();
  });

  describe('registration', () => {
    it('stores a fresh challenge scoped to the user before returning registration options', async () => {
      await service.registerOptions('user1', 'user@example.com');
      expect(prisma.webAuthnChallenge.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { subject: 'user1' } }),
      );
    });

    it('rejects verification when no challenge was ever issued (or it already expired)', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue(null);
      await expect(service.verifyRegistration('user1', {} as any, 'My Phone')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects verification when the stored challenge has expired', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user1', challenge: 'x', expiresAt: new Date(Date.now() - 1000) });
      await expect(service.verifyRegistration('user1', {} as any, undefined)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('persists a new credential only when the SDK reports the ceremony verified', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user1', challenge: 'reg-challenge-abc', expiresAt: new Date(Date.now() + 60_000) });
      verifyRegistrationResponse.mockResolvedValue({
        verified: true,
        registrationInfo: { credential: { id: 'cred-abc', publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ['internal'] } },
      });

      await service.verifyRegistration('user1', {} as any, 'My Laptop');

      expect(prisma.webAuthnCredential.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ userId: 'user1', credentialId: 'cred-abc', deviceName: 'My Laptop' }) }),
      );
      expect(prisma.webAuthnChallenge.delete).toHaveBeenCalledWith({ where: { subject: 'user1' } });
    });

    it('never stores a credential when the SDK reports verification failure', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user1', challenge: 'reg-challenge-abc', expiresAt: new Date(Date.now() + 60_000) });
      verifyRegistrationResponse.mockResolvedValue({ verified: false });

      await expect(service.verifyRegistration('user1', {} as any, undefined)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.webAuthnCredential.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('returns a usable options object for an unknown email — never reveals whether the account exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const options = await service.loginOptions('nobody@example.com');
      expect(options.challenge).toBe('auth-challenge-xyz');
    });

    it('rejects login when the presented credential does not belong to the account named in the request', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user@example.com', challenge: 'c', expiresAt: new Date(Date.now() + 60_000) });
      prisma.user.findUnique.mockResolvedValue({ id: 'user1', isActive: true });
      prisma.webAuthnCredential.findUnique.mockResolvedValue({ id: 'cred-row-1', userId: 'someone-else', credentialId: 'cred-abc' });

      await expect(service.verifyLogin('user@example.com', { id: 'cred-abc' } as any)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('advances the stored counter after a successful login, to detect cloned-authenticator replay next time', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user@example.com', challenge: 'c', expiresAt: new Date(Date.now() + 60_000) });
      prisma.user.findUnique.mockResolvedValue({ id: 'user1', isActive: true });
      prisma.webAuthnCredential.findUnique.mockResolvedValue({ id: 'cred-row-1', userId: 'user1', credentialId: 'cred-abc', publicKey: Buffer.from([1]), counter: 5, transports: [] });
      verifyAuthenticationResponse.mockResolvedValue({ verified: true, authenticationInfo: { newCounter: 6 } });

      const result = await service.verifyLogin('user@example.com', { id: 'cred-abc' } as any);

      expect(result.userId).toBe('user1');
      expect(prisma.webAuthnCredential.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'cred-row-1' }, data: expect.objectContaining({ counter: 6 }) }),
      );
    });

    it('rejects passkey login for a deactivated account', async () => {
      prisma.webAuthnChallenge.findUnique.mockResolvedValue({ subject: 'user@example.com', challenge: 'c', expiresAt: new Date(Date.now() + 60_000) });
      prisma.user.findUnique.mockResolvedValue({ id: 'user1', isActive: false });

      await expect(service.verifyLogin('user@example.com', { id: 'cred-abc' } as any)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.webAuthnCredential.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('removeCredential', () => {
    it('refuses to remove a passkey belonging to a different account', async () => {
      prisma.webAuthnCredential.findUnique.mockResolvedValue({ id: 'cred-row-1', userId: 'someone-else' });
      await expect(service.removeCredential('user1', 'cred-row-1')).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.webAuthnCredential.delete).not.toHaveBeenCalled();
    });
  });
});
