import { Controller, Get, Param, Patch, Body, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CertificatesService } from './certificates.service';
import { ApproveCertificateDto } from '../dto/approve-certificate.dto';

@Controller('certificates')
export class CertificatesController {
  constructor(private certificatesService: CertificatesService) {}

  @Get('me')
  myCertificates(@CurrentUser() user: AuthenticatedUser) {
    return this.certificatesService.myCertificates(user.userId);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get('pending')
  listPending() {
    return this.certificatesService.listPendingApproval();
  }

  // Only Administrators and Super Admins may sign off a certificate — this
  // is the "official" the certificate is issued under, matching how a real
  // institution requires a human with authority to countersign.
  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/approve')
  approve(@Param('id') id: string, @Body() dto: ApproveCertificateDto, @CurrentUser() admin: AuthenticatedUser) {
    return this.certificatesService.approve(id, dto.signatoryName, dto.signatoryTitle, admin.userId);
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

  // Lets a third party (an employer, another institution) verify a
  // signature independently of trusting this API's own verdict.
  @Public()
  @Get('signing-key')
  signingKey() {
    return this.certificatesService.getSigningPublicKey();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/revoke')
  revoke(@Param('id') id: string, @Body('reason') reason: string, @CurrentUser() admin: AuthenticatedUser) {
    return this.certificatesService.revoke(id, reason, admin.userId);
  }
}
