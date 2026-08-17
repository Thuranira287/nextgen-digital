import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService, private config: ConfigService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // 5 attempts/min/IP — brute-force resistance
  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.register(dto, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(dto, this.meta(req));
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken };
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
      sameSite: 'lax', // CSRF mitigation for a token cookie used only by this API
      domain: this.config.get('COOKIE_DOMAIN'),
      expires: expiresAt,
      path: '/auth', // only sent to auth endpoints, minimizing exposure
    });
  }

  private meta(req: Request) {
    return { ip: req.ip, userAgent: req.headers['user-agent'] };
  }
}
