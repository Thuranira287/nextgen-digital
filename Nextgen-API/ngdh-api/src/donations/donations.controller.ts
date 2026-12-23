import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseEnumPipe, Patch, Post, Query, Req, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { Throttle } from '@nestjs/throttler';
import { PaymentProvider, Role } from '@prisma/client';
import type { Request } from 'express';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { DonationsService } from './donations.service';
import { CreateDonationDto } from './dto/donation.dto';

@Controller('donations')
export class DonationsController {
  constructor(private donationsService: DonationsService, private config: ConfigService) {}

  // Public: donors are frequently not logged in. Rate-limited to blunt
  // automated abuse of the payment-initiation path. An Idempotency-Key
  // header is honored if the client sends one, so a retried request (or a
  // doubly-clicked "Donate" button) never creates a second charge.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@Body() dto: CreateDonationDto, @Headers('idempotency-key') idempotencyKey?: string) {
    return this.donationsService.create(dto, undefined, idempotencyKey);
  }

  @Get('me')
  myDonations(@CurrentUser() user: AuthenticatedUser) {
    return this.donationsService.myDonations(user.userId);
  }

  @Roles(Role.FINANCE, Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get()
  listAll(@Query('page') page?: string) {
    return this.donationsService.listAll(page ? Number(page) : 1);
  }

  @Roles(Role.FINANCE, Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/reconcile')
  reconcile(@Param('id') id: string, @CurrentUser() admin: AuthenticatedUser) {
    return this.donationsService.markManualSucceeded(id, admin.userId);
  }

  @Roles(Role.FINANCE, Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/refund')
  refund(@Param('id') id: string, @Body('amountCents') amountCents: number | undefined, @CurrentUser() admin: AuthenticatedUser) {
    return this.donationsService.refund(id, amountCents, admin.userId);
  }

  /**
   * Provider webhook endpoint. `req.rawBody` is populated by Nest when the
   * app is bootstrapped with `{ rawBody: true }` (see main.ts) — required
   * because Stripe's signature check needs the exact, unparsed bytes.
   * Always returns 200 quickly; providers retry aggressively on non-2xx.
   */
  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('webhooks/:provider')
  async webhook(
    @Param('provider', new ParseEnumPipe(PaymentProvider)) provider: PaymentProvider,
    @Req() req: Request & { rawBody?: Buffer },
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    if (provider === PaymentProvider.MPESA) {
      const callbackSecret = this.config.get<string>('MPESA_CALLBACK_SECRET');
      const callbackToken = req.query.token;
      if (
        !callbackSecret ||
        typeof callbackToken !== 'string' ||
        !this.secretsMatch(callbackToken, callbackSecret)
      ) {
        throw new UnauthorizedException('Invalid M-Pesa callback token');
      }
    }
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    return this.donationsService.handleWebhook(provider, raw, headers);
  }

  private secretsMatch(actual: string, expected: string): boolean {
    const actualBuffer = Buffer.from(actual);
    const expectedBuffer = Buffer.from(expected);
    return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
  }
}
