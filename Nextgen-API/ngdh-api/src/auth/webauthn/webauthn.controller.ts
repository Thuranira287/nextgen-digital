import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { Public, CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { WebAuthnService } from './webauthn.service';
import { AuthService } from '../auth.service';
import { WebAuthnLoginOptionsDto, WebAuthnLoginVerifyDto, WebAuthnRegisterVerifyDto } from './dto/webauthn.dto';

@Controller('auth/webauthn')
export class WebAuthnController {
  constructor(private webAuthnService: WebAuthnService, private authService: AuthService, private config: ConfigService) {}

  @Post('register/options')
  registerOptions(@CurrentUser() user: AuthenticatedUser) {
    return this.webAuthnService.registerOptions(user.userId, user.email);
  }

  @Post('register/verify')
  registerVerify(@Body() dto: WebAuthnRegisterVerifyDto, @CurrentUser() user: AuthenticatedUser) {
    return this.webAuthnService.verifyRegistration(user.userId, dto.response as any, dto.deviceName);
  }

  @Get('credentials')
  listCredentials(@CurrentUser() user: AuthenticatedUser) {
    return this.webAuthnService.listCredentials(user.userId);
  }

  @Delete('credentials/:id')
  removeCredential(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.webAuthnService.removeCredential(user.userId, id);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login/options')
  loginOptions(@Body() dto: WebAuthnLoginOptionsDto) {
    return this.webAuthnService.loginOptions(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login/verify')
  async loginVerify(@Body() dto: WebAuthnLoginVerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { userId } = await this.webAuthnService.verifyLogin(dto.email, dto.response as any);
    const meta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    const result = await this.authService.issueSessionForVerifiedUser(userId, meta);

    const cookieName = this.config.get('REFRESH_COOKIE_NAME') ?? 'ngdh_rt';
    const secure = (this.config.get('COOKIE_SECURE') ?? 'false') === 'true';
    res.cookie(cookieName, result.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: secure ? 'none' : 'lax',
      domain: this.config.get('COOKIE_DOMAIN'),
      expires: result.refreshExpiresAt,
      path: this.config.get<string>('REFRESH_COOKIE_PATH') ?? '/',
    });

    return { accessToken: result.accessToken };
  }
}
