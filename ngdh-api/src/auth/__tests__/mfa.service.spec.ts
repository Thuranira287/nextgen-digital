import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, UnauthorizedException, describe, beforeEach, expect,it } from '@nestjs/common';
import { authenticator } from 'otplib';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { MfaService } from '../mfa.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

describe('MfaService', () => {
  let service: MfaService;
  let prisma: any;
  const encryptionKey = randomBytes(32).toString('base64');

  beforeEach(async () => {
    prisma = { user: { findUnique: jest.fn(), update: jest.fn() } };
    const moduleRef = await Test.createTestingModule({
      providers: [
        MfaService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: ConfigService, useValue: { get: (key: string) => (key === 'APP_ENCRYPTION_KEY' ? encryptionKey : undefined) } },
      ],
    }).compile();
    service = moduleRef.get(MfaService);
  });

  describe('beginSetup / verifySetup', () => {
    it('rejects starting setup when MFA is already enabled', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaEnabled: true });
      await expect(service.beginSetup('u1', 'user@example.com')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('generates a real secret, stores it encrypted, and returns a scannable otpauth URL', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaEnabled: false });
      prisma.user.update.mockResolvedValue({});

      const result = await service.beginSetup('u1', 'user@example.com');

      expect(result.otpauthUrl).toContain('otpauth://totp/');
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      const storedSecret = prisma.user.update.mock.calls[0][0].data.mfaSecretEncrypted;
      expect(storedSecret).not.toContain('otpauth'); // never stored in plaintext
      expect(storedSecret.split(':').length).toBe(3); // iv:authTag:ciphertext
    });

    it('completes setup with a real, currently-valid TOTP code and issues usable recovery codes', async () => {
      const secret = authenticator.generateSecret();
      const { encryptField } = require('../../common/crypto/field-encryption.util');
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaSecretEncrypted: encryptField(secret, encryptionKey) });
      prisma.user.update.mockResolvedValue({});

      const validCode = authenticator.generate(secret);
      const result = await service.verifySetup('u1', validCode);

      expect(result.enabled).toBe(true);
      expect(result.recoveryCodes).toHaveLength(8);
      const updateCall = prisma.user.update.mock.calls[0][0];
      expect(updateCall.data.mfaEnabled).toBe(true);
      // Recovery codes must be hashed, never stored in plaintext.
      expect(updateCall.data.mfaRecoveryCodesHashed[0]).not.toBe(result.recoveryCodes[0]);
      const hashMatches = await argon2.verify(updateCall.data.mfaRecoveryCodesHashed[0], result.recoveryCodes[0]);
      expect(hashMatches).toBe(true);
    });

    it('rejects an incorrect TOTP code during setup verification', async () => {
      const secret = authenticator.generateSecret();
      const { encryptField } = require('../../common/crypto/field-encryption.util');
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaSecretEncrypted: encryptField(secret, encryptionKey) });

      await expect(service.verifySetup('u1', '000000')).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('verifyChallenge (login-time)', () => {
    it('accepts a valid, currently-generated TOTP code', async () => {
      const secret = authenticator.generateSecret();
      const { encryptField } = require('../../common/crypto/field-encryption.util');
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaEnabled: true, mfaSecretEncrypted: encryptField(secret, encryptionKey) });

      const result = await service.verifyChallenge('u1', authenticator.generate(secret));
      expect(result).toEqual({ ok: true, usedRecoveryCode: false });
    });

    it('rejects a stale/incorrect code', async () => {
      const secret = authenticator.generateSecret();
      const { encryptField } = require('../../common/crypto/field-encryption.util');
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', mfaEnabled: true, mfaSecretEncrypted: encryptField(secret, encryptionKey) });

      const result = await service.verifyChallenge('u1', '000000');
      expect(result.ok).toBe(false);
    });

    it('accepts a valid recovery code exactly once, then rejects it on replay', async () => {
      const secret = authenticator.generateSecret();
      const { encryptField } = require('../../common/crypto/field-encryption.util');
      const recoveryCode = 'abcd1234ef';
      const hashed = await argon2.hash(recoveryCode, { type: argon2.argon2id });

      const userState = {
        id: 'u1',
        mfaEnabled: true,
        mfaSecretEncrypted: encryptField(secret, encryptionKey),
        mfaRecoveryCodesHashed: [hashed],
      };
      prisma.user.findUnique.mockImplementation(() => Promise.resolve({ ...userState }));
      prisma.user.update.mockImplementation(({ data }: any) => {
        userState.mfaRecoveryCodesHashed = data.mfaRecoveryCodesHashed;
        return Promise.resolve(userState);
      });

      const first = await service.verifyChallenge('u1', recoveryCode);
      expect(first).toEqual({ ok: true, usedRecoveryCode: true });

      const replay = await service.verifyChallenge('u1', recoveryCode);
      expect(replay.ok).toBe(false); // consumed — can't be reused
    });
  });

  describe('disable', () => {
    it('requires the correct password to disable MFA', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', passwordHash: hash });

      await expect(service.disable('u1', 'WrongPassword')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('disables MFA and clears all secret material with the correct password', async () => {
      const hash = await argon2.hash('CorrectPassword123', { type: argon2.argon2id });
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', passwordHash: hash });
      prisma.user.update.mockResolvedValue({});

      const result = await service.disable('u1', 'CorrectPassword123');
      expect(result.disabled).toBe(true);
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { mfaEnabled: false, mfaSecretEncrypted: null, mfaRecoveryCodesHashed: [] } }),
      );
    });
  });
});
