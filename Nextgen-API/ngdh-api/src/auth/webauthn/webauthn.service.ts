import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

const CHALLENGE_TTL_MS = 5 * 60_000;

@Injectable()
export class WebAuthnService {
  constructor(private prisma: PrismaService, private audit: AuditService, private config: ConfigService) {}

  private get rpID(): string {
    return this.config.get<string>('WEBAUTHN_RP_ID') ?? 'localhost';
  }
  private get rpName(): string {
    return this.config.get<string>('WEBAUTHN_RP_NAME') ?? 'NextGen Digital Hub';
  }
  private get origin(): string {
    return this.config.get<string>('WEBAUTHN_ORIGIN') ?? 'http://localhost:5500';
  }

  async registerOptions(userId: string, userEmail: string) {
    const existing = await this.prisma.webAuthnCredential.findMany({ where: { userId } });

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpID,
      userName: userEmail,
      userDisplayName: userEmail,
      attestationType: 'none',
      excludeCredentials: existing.map((c: any) => ({ id: c.credentialId, transports: c.transports })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' },
    });

    await this.saveChallenge(userId, options.challenge);
    return options;
  }

  async verifyRegistration(userId: string, response: RegistrationResponseJSON, deviceName: string | undefined) {
    const expectedChallenge = await this.consumeChallenge(userId);

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new UnauthorizedException('Passkey registration could not be verified');
    }

    const { credential } = verification.registrationInfo;
    await this.prisma.webAuthnCredential.create({
      data: {
        userId,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports ?? [],
        deviceName: deviceName ?? 'Passkey',
      },
    });

    await this.audit.record({ userId, action: 'auth.webauthn.registered', metadata: { deviceName } });
    return { verified: true };
  }

  async listCredentials(userId: string) {
    return this.prisma.webAuthnCredential.findMany({
      where: { userId },
      select: { id: true, deviceName: true, createdAt: true, lastUsedAt: true, transports: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removeCredential(userId: string, credentialRowId: string) {
    const credential = await this.prisma.webAuthnCredential.findUnique({ where: { id: credentialRowId } });
    if (!credential || credential.userId !== userId) {
      throw new ForbiddenException('This passkey does not belong to your account');
    }
    await this.prisma.webAuthnCredential.delete({ where: { id: credentialRowId } });
    await this.audit.record({ userId, action: 'auth.webauthn.removed', entityType: 'WebAuthnCredential', entityId: credentialRowId });
    return { removed: true };
  }

  /**
   * Always returns a usable options object, even for an unknown email —
   * with an empty allowCredentials list rather than an error — so this
   * endpoint can't be used to enumerate registered accounts.
   */
  async loginOptions(email: string) {
    const normalized = email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    const credentials = user?.isActive
      ? await this.prisma.webAuthnCredential.findMany({ where: { userId: user.id } })
      : [];

    const options = await generateAuthenticationOptions({
      rpID: this.rpID,
      allowCredentials: credentials.map((c: any) => ({ id: c.credentialId, transports: c.transports })),
      userVerification: 'preferred',
    });

    await this.saveChallenge(normalized, options.challenge);
    return options;
  }

  async verifyLogin(email: string, response: AuthenticationResponseJSON): Promise<{ userId: string }> {
    const normalized = email.toLowerCase();
    const expectedChallenge = await this.consumeChallenge(normalized);

    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user || !user.isActive) throw new UnauthorizedException('Passkey sign-in failed');

    const credential = await this.prisma.webAuthnCredential.findUnique({ where: { credentialId: response.id } });
    if (!credential || credential.userId !== user.id) {
      throw new UnauthorizedException('Passkey sign-in failed');
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: this.origin,
      expectedRPID: this.rpID,
      credential: { id: credential.credentialId, publicKey: new Uint8Array(credential.publicKey), counter: credential.counter, transports: credential.transports as any },
    });

    if (!verification.verified) {
      throw new UnauthorizedException('Passkey sign-in failed');
    }

    await this.prisma.webAuthnCredential.update({
      where: { id: credential.id },
      data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() },
    });

    await this.audit.record({ userId: user.id, action: 'auth.webauthn.login_success' });
    return { userId: user.id };
  }

  private async saveChallenge(subject: string, challenge: string) {
    await this.prisma.webAuthnChallenge.upsert({
      where: { subject },
      update: { challenge, expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS) },
      create: { subject, challenge, expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS) },
    });
  }

  private async consumeChallenge(subject: string): Promise<string> {
    const row = await this.prisma.webAuthnChallenge.findUnique({ where: { subject } });
    if (!row || row.expiresAt < new Date()) {
      throw new BadRequestException('This request has expired — please try again');
    }
    await this.prisma.webAuthnChallenge.delete({ where: { subject } });
    return row.challenge;
  }
}
