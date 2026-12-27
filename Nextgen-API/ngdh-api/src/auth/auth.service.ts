import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomBytes, createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { EMAIL_PROVIDER } from '../email/email.module';
import { EmailProviderStrategy } from '../email/email-provider.interface';
import { Role } from '@prisma/client';
import { AcceptStaffInvitationDto, CreateStaffInvitationDto } from './dto/staff-invitation.dto';

interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly maxFailedLogins: number;
  private readonly lockoutMinutes: number;

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private audit: AuditService,
    @Inject(EMAIL_PROVIDER) private emailProvider: EmailProviderStrategy,
  ) {
    this.maxFailedLogins = Number(this.config.get('MAX_FAILED_LOGINS') ?? 5);
    this.lockoutMinutes = Number(this.config.get('LOCKOUT_MINUTES') ?? 15);
  }

  async register(dto: RegisterDto, meta: RequestMeta) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) {
      // Same response as a generic failure would be even safer against
      // account enumeration; ConflictException is used here for UX clarity
      // since public self-registration (not password reset) is lower risk.
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        fullName: dto.fullName,
        phone: dto.phone,
        passwordHash,
        role: 'STUDENT',
      },
    });

    await this.audit.record({
      userId: user.id,
      action: 'auth.register',
      entityType: 'User',
      entityId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    await this.issueEmailVerification(user.id, user.email, user.fullName, meta);
    return { verificationRequired: true as const, email: user.email };
  }

  async createStaffInvitation(
    dto: CreateStaffInvitationDto,
    actor: { userId: string; role: string },
    meta: RequestMeta,
  ) {
    const creatableRoles: Role[] = [Role.FINANCE, Role.TRAINER, Role.VOLUNTEER, Role.ADMINISTRATOR];
    if (!creatableRoles.includes(dto.role)) throw new BadRequestException('This role cannot be invited');
    if (dto.role === Role.ADMINISTRATOR && actor.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only a Super Admin can invite Administrators');
    }

    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('An account with this email already exists');
    }

    const rawToken = randomBytes(32).toString('base64url');
    const user = await this.prisma.$transaction(async (tx) => {
      const invitedUser = await tx.user.create({
        data: {
          email,
          fullName: dto.fullName.trim(),
          phone: dto.phone,
          role: dto.role,
          passwordHash: null,
          emailVerifiedAt: null,
        },
      });
      await tx.staffInvitationToken.create({
        data: {
          userId: invitedUser.id,
          tokenHash: this.hashToken(rawToken),
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        },
      });
      return invitedUser;
    });

    const baseUrl =
      this.config.get<string>('STAFF_INVITATION_URL') ??
      `${this.config.get<string>('SITE_URL') ?? 'http://localhost:5500'}/portal-login.html?acceptInvite=`;
    const invitationUrl = baseUrl.includes('acceptInvite=')
      ? `${baseUrl}${encodeURIComponent(rawToken)}`
      : `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}acceptInvite=${encodeURIComponent(rawToken)}`;
    const safeName = dto.fullName.replace(/[&<>"']/g, (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char),
    );

    try {
      await this.emailProvider.send({
        to: email,
        subject: 'Your NextGen Digital Hub staff account invitation',
        html:
          `<p>Hello ${safeName},</p>` +
          `<p>You have been invited to join NextGen Digital Hub as ${dto.role.replace(/_/g, ' ')}.</p>` +
          `<p><a href="${invitationUrl}">Accept invitation and set your password</a></p>` +
          '<p>This link expires in 48 hours. If you were not expecting this invitation, you can ignore this email.</p>',
      });
    } catch (error) {
      await this.prisma.staffInvitationToken.deleteMany({ where: { userId: user.id } });
      await this.prisma.user.delete({ where: { id: user.id } });
      await this.audit.record({
        action: 'auth.staff_invitation.send_failed',
        metadata: { email, error: error instanceof Error ? error.message : 'Unknown error' },
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new ServiceUnavailableException('Could not send the staff invitation email. Please try again later.');
    }

    await this.audit.record({
      userId: actor.userId,
      action: 'auth.staff_invitation.sent',
      entityType: 'User',
      entityId: user.id,
      metadata: { role: dto.role },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { invited: true as const, email, role: dto.role };
  }

  async acceptStaffInvitation(dto: AcceptStaffInvitationDto, meta: RequestMeta) {
    const stored = await this.prisma.staffInvitationToken.findUnique({
      where: { tokenHash: this.hashToken(dto.token) },
      include: { user: true },
    });
    if (!stored || stored.usedAt || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw new BadRequestException('Invalid or expired staff invitation');
    }

    const now = new Date();
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.staffInvitationToken.updateMany({
        where: { id: stored.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (result.count !== 1) throw new BadRequestException('Invalid or expired staff invitation');
      await tx.user.update({
        where: { id: stored.userId },
        data: { passwordHash, emailVerifiedAt: now },
      });
    });

    await this.audit.record({
      userId: stored.userId,
      action: 'auth.staff_invitation.accepted',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { accepted: true as const, email: stored.user.email };
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Constant-shape response whether the user exists or not, to resist
    // account enumeration. We still run a hash comparison against a dummy
    // hash when no user is found, so response timing doesn't leak existence.
    const dummyHash = '$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$RCbNhX6XCX8xEHhHTHTPUXY7XZQY8XZ9j8oBQVLh+bU';
    if (!user || !user.passwordHash) {
      await argon2.verify(dummyHash, dto.password).catch(() => false);
      await this.audit.record({ action: 'auth.login.failure', metadata: { email }, ip: meta.ip, userAgent: meta.userAgent });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.audit.record({
        userId: user.id,
        action: 'auth.login.blocked_locked',
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new ForbiddenException(
        `Account temporarily locked due to repeated failed logins. Try again after ${user.lockedUntil.toISOString()}.`,
      );
    }

    if (!user.isActive) {
      throw new ForbiddenException('This account has been deactivated');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.registerFailedLogin(user.id);
      await this.audit.record({
        userId: user.id,
        action: 'auth.login.failure',
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.emailVerifiedAt) {
      await this.audit.record({
        userId: user.id,
        action: 'auth.login.email_not_verified',
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new ForbiddenException('Email address is not verified');
    }

    // Successful login resets the failure counter.
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });

    if (user.mfaEnabled) {
      // Password was correct, but the account requires a second factor —
      // issue a short-lived challenge token instead of real session tokens.
      // Nothing that grants access to data is handed out until the TOTP
      // code (or a recovery code) is verified via /auth/mfa/challenge.
      const challengeToken = await this.jwt.signAsync(
        { sub: user.id, type: 'mfa_challenge' },
        { secret: this.config.getOrThrow('JWT_ACCESS_SECRET'), expiresIn: '5m' },
      );
      await this.audit.record({ userId: user.id, action: 'auth.login.mfa_challenge_issued', ip: meta.ip, userAgent: meta.userAgent });
      return { mfaRequired: true as const, challengeToken };
    }

    await this.audit.record({
      userId: user.id,
      action: 'auth.login.success',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return this.issueTokenPair(user.id, user.email, user.role, meta);
  }

  /**
   * Completes a login that required MFA: verifies the short-lived challenge
   * token (proves the password step already succeeded) and the TOTP/
   * recovery code, then issues real session tokens exactly like a normal
   * login would.
   */
  async completeMfaChallenge(challengeToken: string, code: string, verifyChallenge: (userId: string, code: string) => Promise<{ ok: boolean; usedRecoveryCode: boolean }>, meta: RequestMeta) {
    let payload: { sub: string; type: string };
    try {
      payload = await this.jwt.verifyAsync(challengeToken, { secret: this.config.getOrThrow('JWT_ACCESS_SECRET') });
    } catch {
      throw new UnauthorizedException('This MFA challenge has expired — please log in again');
    }
    if (payload.type !== 'mfa_challenge') {
      throw new UnauthorizedException('Invalid challenge token');
    }

    const result = await verifyChallenge(payload.sub, code);
    if (!result.ok) {
      await this.audit.record({ userId: payload.sub, action: 'auth.mfa.challenge_failed', ip: meta.ip, userAgent: meta.userAgent });
      throw new UnauthorizedException('Incorrect code');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw new UnauthorizedException('Account unavailable');

    await this.audit.record({
      userId: user.id,
      action: 'auth.login.success',
      metadata: { viaRecoveryCode: result.usedRecoveryCode },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return this.issueTokenPair(user.id, user.email, user.role, meta);
  }

  async verifyEmail(token: string, meta: RequestMeta) {
    if (!token || token.length < 32) {
      throw new BadRequestException('Invalid or expired verification link');
    }

    const tokenHash = this.hashToken(token);
    const stored = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired verification link');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.emailVerificationToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.emailVerificationToken.deleteMany({
        where: { userId: stored.userId, id: { not: stored.id } },
      }),
    ]);

    await this.audit.record({
      userId: stored.userId,
      action: 'auth.email_verified',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { verified: true as const };
  }

  async resendEmailVerification(email: string, meta: RequestMeta) {
    const normalized = email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (user && user.isActive && !user.emailVerifiedAt) {
      await this.issueEmailVerification(user.id, user.email, user.fullName, meta);
      await this.audit.record({
        userId: user.id,
        action: 'auth.email_verification.resent',
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
    }
    return { sent: true as const };
  }

  /**
   * Refresh-token rotation with reuse detection: each refresh consumes the
   * presented token and issues a new one in the same "family". If a token
   * is presented that's already been revoked/replaced — a sign it was
   * stolen and replayed — the ENTIRE family is revoked, forcing re-login
   * everywhere, and the event is audited as a likely compromise.
   */
  async refresh(rawRefreshToken: string, meta: RequestMeta): Promise<TokenPair> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored) {
      throw new UnauthorizedException('Invalid session, please log in again');
    }

    if (stored.revokedAt || stored.expiresAt < new Date()) {
      // Reuse of an already-rotated/expired token: revoke the whole family.
      await this.prisma.refreshToken.updateMany({
        where: { family: stored.family, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        userId: stored.userId,
        action: 'auth.refresh.reuse_detected',
        metadata: { family: stored.family },
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Session invalidated, please log in again');
    }

    const user = await this.prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid session, please log in again');
    }
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('Email address is not verified');
    }

    // Rotate: revoke the old token, issue a new one in the same family.
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokenPair(user.id, user.email, user.role, meta, stored.family);
  }

  async logout(rawRefreshToken: string, userId: string, meta: RequestMeta) {
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, userId },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({ userId, action: 'auth.logout', ip: meta.ip, userAgent: meta.userAgent });
  }

  /** Revokes every active session for a user — used on password change or admin-forced logout. */
  async revokeAllSessions(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async registerFailedLogin(userId: string) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { failedLoginCount: { increment: 1 } },
    });

    if (user.failedLoginCount >= this.maxFailedLogins) {
      const lockedUntil = new Date(Date.now() + this.lockoutMinutes * 60_000);
      await this.prisma.user.update({ where: { id: userId }, data: { lockedUntil } });
      await this.audit.record({ userId, action: 'auth.account.locked', metadata: { lockedUntil } });
    }
  }

  /**
   * Handles both Google and Microsoft sign-in. Three cases: (1) this OAuth
   * identity has signed in before — log them in directly; (2) the email
   * already has a password-based account — link the OAuth identity to it
   * rather than creating a confusing duplicate account; (3) brand new —
   * create an account with no password (OAuth-only login) and an
   * already-verified email, since the provider has already confirmed it.
   */
  async loginOrRegisterOAuth(
    profile: { provider: 'google' | 'microsoft'; providerId: string; email: string; fullName: string },
    meta: RequestMeta,
  ) {
    const idField = profile.provider === 'google' ? 'googleId' : 'microsoftId';
    const email = profile.email.toLowerCase();

    let user = await this.prisma.user.findFirst({ where: { [idField]: profile.providerId } });

    if (!user) {
      const existingByEmail = await this.prisma.user.findUnique({ where: { email } });
      if (existingByEmail) {
        user = await this.prisma.user.update({
          where: { id: existingByEmail.id },
          data: { [idField]: profile.providerId, emailVerifiedAt: existingByEmail.emailVerifiedAt ?? new Date() },
        });
        await this.audit.record({ userId: user.id, action: `auth.oauth.linked.${profile.provider}`, ip: meta.ip, userAgent: meta.userAgent });
      } else {
        user = await this.prisma.user.create({
          data: {
            email,
            fullName: profile.fullName,
            emailVerifiedAt: new Date(), // the OAuth provider already verified this email
            role: 'STUDENT',
            [idField]: profile.providerId,
          },
        });
        await this.audit.record({ userId: user.id, action: `auth.oauth.registered.${profile.provider}`, ip: meta.ip, userAgent: meta.userAgent });
      }
    }

    if (!user.isActive) throw new ForbiddenException('This account has been deactivated');

    await this.audit.record({ userId: user.id, action: 'auth.login.success', metadata: { via: profile.provider }, ip: meta.ip, userAgent: meta.userAgent });
    return this.issueTokenPair(user.id, user.email, user.role, meta);
  }

  /** Issues a real session for a user whose identity has already been verified by another means (WebAuthn, an OAuth callback, etc). */
  async issueSessionForVerifiedUser(userId: string, meta: RequestMeta) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) throw new ForbiddenException('This account is unavailable');
    if (!user.emailVerifiedAt) throw new ForbiddenException('Email address is not verified');
    await this.audit.record({ userId: user.id, action: 'auth.login.success', metadata: { via: 'webauthn' }, ip: meta.ip, userAgent: meta.userAgent });
    return this.issueTokenPair(user.id, user.email, user.role, meta);
  }

  private async issueTokenPair(    userId: string,
    email: string,
    role: string,
    meta: RequestMeta,
    family?: string,
  ): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email, role, type: 'access' },
      {
        secret: this.config.getOrThrow('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get('JWT_ACCESS_TTL') ?? '15m',
      },
    );

    const rawRefreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const ttlDays = this.parseDays(this.config.get('JWT_REFRESH_TTL') ?? '30d');
    const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        family: family ?? randomBytes(16).toString('hex'),
        expiresAt,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    return { accessToken, refreshToken: rawRefreshToken, refreshExpiresAt: expiresAt };
  }

  /** Refresh tokens are only ever stored as a SHA-256 hash — never plaintext — like a password. */
  private async issueEmailVerification(userId: string, email: string, fullName: string, meta: RequestMeta) {
    await this.prisma.emailVerificationToken.deleteMany({ where: { userId } });

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.emailVerificationToken.create({
      data: { userId, tokenHash, expiresAt },
    });

    const configuredUrl = this.config.get('EMAIL_VERIFICATION_URL');
    const verificationPage = configuredUrl
      ? configuredUrl
      : `${this.config.get('OAUTH_SUCCESS_REDIRECT_URL') ?? 'http://localhost:5500/portal-login.html'}`
          .split('?')[0]
          .concat('?verifyEmail=');
    const verificationUrl = verificationPage.includes('verifyEmail=')
      ? `${verificationPage}${encodeURIComponent(rawToken)}`
      : `${verificationPage}${verificationPage.includes('?') ? '&' : '?'}verifyEmail=${encodeURIComponent(rawToken)}`;

    const safeName = fullName.replace(/[&<>"']/g, (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char),
    );

    try {
      await this.emailProvider.send({
        to: email,
        subject: 'Verify your NextGen Digital Hub email',
        html:
          `<p>Hello ${safeName},</p>` +
          '<p>Verify your email address to activate your NextGen Digital Hub account.</p>' +
          `<p><a href="${verificationUrl}">Verify email address</a></p>` +
          '<p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>',
      });
    } catch (error) {
      await this.audit.record({
        userId,
        action: 'auth.email_verification.send_failed',
        metadata: { error: error instanceof Error ? error.message : 'Unknown error' },
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new ServiceUnavailableException('Could not send verification email. Please try again later.');
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private parseDays(ttl: string): number {
    const match = /^(\d+)d$/.exec(ttl);
    return match ? Number(match[1]) : 30;
  }
}
