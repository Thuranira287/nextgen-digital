import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyMfaSetupDto, MfaChallengeDto, DisableMfaDto } from './dto/mfa.dto';
import { ResendEmailVerificationDto, VerifyEmailDto } from './dto/email-verification.dto';
import { AcceptStaffInvitationDto } from './dto/staff-invitation.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService, private mfaService: MfaService, private config: ConfigService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // 5 attempts/min/IP — brute-force resistance
  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, this.meta(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    return this.authService.verifyEmail(dto.token, this.meta(req));
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  resendEmailVerification(@Body() dto: ResendEmailVerificationDto, @Req() req: Request) {
    return this.authService.resendEmailVerification(dto.email, this.meta(req));
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('accept-staff-invitation')
  acceptStaffInvitation(@Body() dto: AcceptStaffInvitationDto, @Req() req: Request) {
    return this.authService.acceptStaffInvitation(dto, this.meta(req));
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto, this.meta(req));
    if ('mfaRequired' in result) {
      return result; // { mfaRequired: true, challengeToken } — no session cookie until the second factor is verified
    }
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('mfa/challenge')
  async mfaChallenge(@Body() dto: MfaChallengeDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.completeMfaChallenge(
      dto.challengeToken,
      dto.code,
      (userId, code) => this.mfaService.verifyChallenge(userId, code),
      this.meta(req),
    );
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Post('mfa/setup')
  mfaSetup(@CurrentUser() user: AuthenticatedUser) {
    return this.mfaService.beginSetup(user.userId, user.email);
  }

  @HttpCode(HttpStatus.OK)
  @Post('mfa/setup/verify')
  mfaSetupVerify(@Body() dto: VerifyMfaSetupDto, @CurrentUser() user: AuthenticatedUser) {
    return this.mfaService.verifySetup(user.userId, dto.code);
  }

  @HttpCode(HttpStatus.OK)
  @Post('mfa/disable')
  mfaDisable(@Body() dto: DisableMfaDto, @CurrentUser() user: AuthenticatedUser) {
    return this.mfaService.disable(user.userId, dto.password);
  }

  // --- OAuth (Google / Microsoft) ---
  // The Guard itself redirects the browser to the provider's consent
  // screen; this handler body never actually runs for the initiating GET.
  @Public()
  @UseGuards(AuthGuard('google'))
  @Get('google')
  googleAuth() {}

  @Public()
  @UseGuards(AuthGuard('google'))
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res, 'google');
  }

  @Public()
  @UseGuards(AuthGuard('microsoft'))
  @Get('microsoft')
  microsoftAuth() {}

  @Public()
  @UseGuards(AuthGuard('microsoft'))
  @Get('microsoft/callback')
  async microsoftCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res, 'microsoft');
  }

  private async handleOAuthCallback(req: Request, res: Response, provider: 'google' | 'microsoft') {
    const profile = req.user as { providerId: string; email: string; fullName: string };
    const result = await this.authService.loginOrRegisterOAuth({ provider, ...profile }, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);

    // Hand the access token to the frontend via a URL fragment (never a
    // query string, which servers/proxies commonly log) — the SPA-free
    // static site's portal-login.js reads it from location.hash and stores
    // it in memory immediately, then clears the fragment from the URL bar.
    const redirectUrl = this.config.get<string>('OAUTH_SUCCESS_REDIRECT_URL') ?? 'http://localhost:5500/portal-login.html';
    res.redirect(`${redirectUrl}#accessToken=${encodeURIComponent(result.accessToken)}`);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieName = this.config.get('REFRESH_COOKIE_NAME') ?? 'ngdh_rt';
    const raw = req.cookies?.[cookieName];
    if (!raw) throw new UnauthorizedException('No session found');

    const result = await this.authService.refresh(raw, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cookieName = this.config.get('REFRESH_COOKIE_NAME') ?? 'ngdh_rt';
    const raw = req.cookies?.[cookieName];
    if (raw) await this.authService.logout(raw, user.userId, this.meta(req));
    res.clearCookie(cookieName);
    return { success: true };
  }

  private setRefreshCookie(res: Response, token: string, expiresAt: Date) {
    const cookieName = this.config.get('REFRESH_COOKIE_NAME') ?? 'ngdh_rt';
    const secure = (this.config.get('COOKIE_SECURE') ?? 'false') === 'true';
    res.cookie(cookieName, token, {
      httpOnly: true, // inaccessible to JS — mitigates XSS token theft
      secure, // HTTPS only in production
      sameSite: secure ? 'none' : 'lax',
      domain: this.config.get('COOKIE_DOMAIN'),
      expires: expiresAt,
      path: this.config.get<string>('REFRESH_COOKIE_PATH') ?? '/',
    });
  }

  private meta(req: Request) {
    return { ip: req.ip, userAgent: req.headers['user-agent'] };
  }
}
