import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateDonationDto } from './dto/donation.dto';
import { PaymentProviderStrategy } from './providers/payment-provider.interface';
import { ManualProvider } from './providers/manual.provider';
import { MpesaProvider } from './providers/mpesa.provider';
import { StripeProvider } from './providers/stripe.provider';

@Injectable()
export class DonationsService {
  private readonly logger = new Logger(DonationsService.name);
  private readonly providers: Record<PaymentProvider, PaymentProviderStrategy>;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    manual: ManualProvider,
    mpesa: MpesaProvider,
    stripe: StripeProvider,
  ) {
    // PayPal intentionally omitted from v1 — same pattern as Stripe/M-Pesa
    // to add later; routing to it currently falls back to "not configured".
    this.providers = {
      MANUAL: manual,
      MPESA: mpesa,
      STRIPE: stripe,
      AIRTEL_MONEY: mpesa, // Airtel Money uses a near-identical STK flow; swap for a dedicated provider when integrating for real
      PAYPAL: manual,
    };
  }

  async create(dto: CreateDonationDto, donorId: string | undefined) {
    const donation = await this.prisma.donation.create({
      data: {
        donorId,
        donorEmail: dto.donorEmail.toLowerCase(),
        donorName: dto.donorName,
        isAnonymousPublic: dto.isAnonymousPublic ?? false,
        amountCents: dto.amountCents,
        frequency: dto.frequency,
        provider: dto.provider,
        status: 'PENDING',
      },
    });

    const strategy = this.providers[dto.provider];
    try {
      const result = await strategy.initiate(donation, { msisdn: dto.msisdn });
      if (result.providerRef) {
        await this.prisma.donation.update({ where: { id: donation.id }, data: { providerRef: result.providerRef } });
      }
      await this.audit.record({
        userId: donorId,
        action: 'donation.initiated',
        entityType: 'Donation',
        entityId: donation.id,
        metadata: { provider: dto.provider, amountCents: dto.amountCents },
      });
      return { donationId: donation.id, ...result };
    } catch (err) {
      this.logger.error(`Failed to initiate donation ${donation.id}`, err as Error);
      await this.prisma.donation.update({ where: { id: donation.id }, data: { status: 'FAILED' } });
      throw new BadRequestException((err as Error).message);
    }
  }

  /**
   * Handles an inbound provider webhook. Signature verification happens
   * inside the provider strategy — this method never trusts rawPayload
   * until that's passed. Idempotent via the WebhookEvent unique constraint:
   * a provider redelivering the same event is a no-op, not a double-credit.
   */
  async handleWebhook(
    providerName: PaymentProvider,
    rawBody: Buffer | string,
    headers: Record<string, string | string[] | undefined>,
  ) {
    const strategy = this.providers[providerName];
    const result = await strategy.verifyAndParseWebhook(rawBody, headers);

    const alreadyProcessed = await this.prisma.webhookEvent.findUnique({
      where: { provider_externalId: { provider: providerName, externalId: result.externalId } },
    });
    if (alreadyProcessed) {
      this.logger.log(`Ignoring duplicate ${providerName} webhook event ${result.externalId}`);
      return { received: true, duplicate: true };
    }
    await this.prisma.webhookEvent.create({ data: { provider: providerName, externalId: result.externalId } });

    const donation = await this.prisma.donation.findFirst({
      where: { providerRef: result.donationProviderRef, provider: providerName },
    });
    if (!donation) {
      this.logger.warn(`Webhook for unknown donation ref ${result.donationProviderRef} (${providerName})`);
      return { received: true, matched: false };
    }

    await this.prisma.paymentTransaction.create({
      data: { donationId: donation.id, provider: providerName, status: result.status, rawPayload: result.rawPayload as any },
    });

    const receiptNumber = result.status === 'SUCCEEDED' ? this.generateReceiptNumber() : undefined;
    await this.prisma.donation.update({
      where: { id: donation.id },
      data: { status: result.status, ...(receiptNumber ? { receiptNumber } : {}) },
    });

    await this.audit.record({
      action: `donation.webhook.${result.status.toLowerCase()}`,
      entityType: 'Donation',
      entityId: donation.id,
      metadata: { provider: providerName, externalId: result.externalId },
    });

    return { received: true, matched: true, status: result.status };
  }

  async myDonations(donorId: string) {
    return this.prisma.donation.findMany({ where: { donorId }, orderBy: { createdAt: 'desc' } });
  }

  /** Admin/finance view of every donation, most recent first. */
  async listAll(page = 1, pageSize = 50) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.prisma.donation.findMany({ orderBy: { createdAt: 'desc' }, skip, take: pageSize }),
      this.prisma.donation.count(),
    ]);
    return { items, total, page, pageSize };
  }

  /** Admin reconciliation for MANUAL donations (bank transfer, cash, etc). */
  async markManualSucceeded(donationId: string, actingAdminId: string) {
    const donation = await this.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation) throw new NotFoundException('Donation not found');
    const receiptNumber = this.generateReceiptNumber();
    const updated = await this.prisma.donation.update({
      where: { id: donationId },
      data: { status: 'SUCCEEDED', receiptNumber },
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'donation.manual.reconciled',
      entityType: 'Donation',
      entityId: donationId,
    });
    return updated;
  }

  private generateReceiptNumber(): string {
    return `RCPT-${new Date().getFullYear()}-${randomBytes(5).toString('hex').toUpperCase()}`;
  }
}
