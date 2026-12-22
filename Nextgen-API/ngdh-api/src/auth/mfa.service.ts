import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { encryptField, decryptField } from '../common/crypto/field-encryption.util';

@Injectable()
export class MfaService {
  constructor(private prisma: PrismaService, private audit: AuditService, private config: ConfigService) {}

  private get encryptionKey(): string {
    const key = this.config.get<string>('APP_ENCRYPTION_KEY');
    if (!key) {
      throw new BadRequestException(
        'MFA is not available — APP_ENCRYPTION_KEY is not set (run scripts/generate-encryption-key.ts to create one).',
      );
    }
    return key;
  }

  async beginSetup(userId: string, userEmail: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.mfaEnabled) throw new BadRequestException('MFA is already enabled on this account');

    const secret = authenticator.generateSecret();
    const encrypted = encryptField(secret, this.encryptionKey);
    await this.prisma.user.update({ where: { id: userId }, data: { mfaSecretEncrypted: encrypted } });

    const otpauthUrl = authenticator.keyuri(userEmail, 'NextGen Digital Hub', secret);
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    return { otpauthUrl, qrCodeDataUrl };
  }

  async verifySetup(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaSecretEncrypted) throw new BadRequestException('No pending MFA setup for this account — call setup first');

    const secret = decryptField(user.mfaSecretEncrypted, this.encryptionKey);
    if (!authenticator.check(code, secret)) {
      throw new UnauthorizedException('Incorrect code — check your authenticator app and try again');
    }

    const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(5).toString('hex'));
    const hashedCodes = await Promise.all(recoveryCodes.map((c) => argon2.hash(c, { type: argon2.argon2id })));

    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: true, mfaRecoveryCodesHashed: hashedCodes },
    });
    await this.audit.record({ userId, action: 'auth.mfa.enabled' });

    return { enabled: true, recoveryCodes };
  }

  async disable(userId: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Incorrect password');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: false, mfaSecretEncrypted: null, mfaRecoveryCodesHashed: [] },
    });
    await this.audit.record({ userId, action: 'auth.mfa.disabled' });
    return { disabled: true };
  }

  async verifyChallenge(userId: string, code: string): Promise<{ ok: boolean; usedRecoveryCode: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new ForbiddenException('MFA is not enabled on this account');
    }

    const secret = decryptField(user.mfaSecretEncrypted, this.encryptionKey);
    if (authenticator.check(code, secret)) {
      return { ok: true, usedRecoveryCode: false };
    }

    const hashedCodes = (user.mfaRecoveryCodesHashed as string[] | null) ?? [];
    for (let i = 0; i < hashedCodes.length; i++) {
      if (await argon2.verify(hashedCodes[i], code).catch(() => false)) {
        const remaining = hashedCodes.filter((_, idx) => idx !== i);
        await this.prisma.user.update({ where: { id: userId }, data: { mfaRecoveryCodesHashed: remaining } });
        await this.audit.record({ userId, action: 'auth.mfa.recovery_code_used', metadata: { remaining: remaining.length } });
        return { ok: true, usedRecoveryCode: true };
      }
    }

    return { ok: false, usedRecoveryCode: false };
  }
}
