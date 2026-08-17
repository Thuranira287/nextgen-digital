import { Controller, Get, Param, Patch, Body, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CertificatesService } from './certificates.service';

@Controller('certificates')
export class CertificatesController {
  constructor(private certificatesService: CertificatesService) {}

  @Get('me')
  myCertificates(@CurrentUser() user: AuthenticatedUser) {
    return this.certificatesService.myCertificates(user.userId);
  }

  // Public, but tightly rate-limited: certificate codes are high-entropy,
  // but we still don't want to make brute-force enumeration cheap.
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('verify/:code')
  verify(@Param('code') code: string) {
    return this.certificatesService.verify(code);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('verify/:code/qr')
  qrCode(@Param('code') code: string) {
    return this.certificatesService.qrCodeDataUrl(code);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/revoke')
  revoke(@Param('id') id: string, @Body('reason') reason: string, @CurrentUser() admin: AuthenticatedUser) {
    return this.certificatesService.revoke(id, reason, admin.userId);
  }
}
