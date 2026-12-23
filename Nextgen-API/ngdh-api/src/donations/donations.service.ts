import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateDonationDto } from './dto/donation.dto';
import { PaymentProviderStrategy } from './providers/payment-provider.interface';
import { ManualProvider } from './providers/manual.provider';
import { MpesaProvider } from './providers/mpesa.provider';
import { AirtelMoneyProvider } from './providers/airtel-money.provider';
import { StripeProvider } from './providers/stripe.provider';
import { PayPalProvider } from './providers/paypal.provider';

@Injectable()
export class DonationsService {
  private readonly logger = new Logger(DonationsService.name);
  private readonly providers: Record<PaymentProvider, PaymentProviderStrategy>;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    manual: ManualProvider,
    mpesa: MpesaProvider,
    airtel: AirtelMoneyProvider,
    stripe: StripeProvider,
    paypal: PayPalProvider,
  ) {
    this.providers = {
      MANUAL: manual,
      MPESA: mpesa,
      AIRTEL_MONEY: airtel,
      STRIPE: stripe,
      PAYPAL: paypal,
    };
  }

  /**
   * Creates a donation and initiates the charge with the chosen provider.
   * `idempotencyKey`, when supplied, prevents a network retry or a
   * doubly-clicked "Donate" button from creating a second charge for the
   * same donor action — a client generates one UUID per donation attempt
   * and resends the same key on retry.
   */
  async create(dto: CreateDonationDto, donorId: string | undefined, idempotencyKey: string | undefined) {
    if (idempotencyKey) {
      const existing = await this.prisma.donation.findFirst({ where: { idempotencyKey } });
      if (existing) {
        return { donationId: existing.id, replayed: true, status: existing.status };
      }
    }

    const donation = await this.prisma.donation.create({
      data: {
        donorId,
        donorEmail: dto.donorEmail.toLowerCase(),
        donorName: dto.donorName,
        isAnonymousPublic: dto.isAnonymousPublic ?? false,
        amountCents: dto.amountCents,
        currency: dto.currency ?? 'KES',
        frequency: dto.frequency,
        provider: dto.provider,
        status: 'PENDING',
        idempotencyKey,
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
      // Log the real provider error server-side for debugging, but never
      // surface raw gateway error text (which can include account details,
      // internal codes, or stack traces) directly to the donor.
      this.logger.error(`Failed to initiate donation ${donation.id}`, err as Error);
      await this.prisma.donation.update({ where: { id: donation.id }, data: { status: 'FAILED' } });
      await this.audit.record({
        userId: donorId,
        action: 'donation.initiate_failed',
        entityType: 'Donation',
        entityId: donation.id,
        metadata: { provider: dto.provider, error: (err as Error).message },
      });
      throw new BadRequestException('We could not start this payment. Please try again or choose a different payment method.');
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

    const donation = await this.prisma.donation.findFirst({
      where: { providerRef: result.donationProviderRef, provider: providerName },
    });
    if (!donation) {
      await this.prisma.webhookEvent.create({ data: { provider: providerName, externalId: result.externalId } });
      this.logger.warn(`Webhook for unknown donation ref ${result.donationProviderRef} (${providerName})`);
      return { received: true, matched: false };
    }
    if (result.amountCents !== undefined && result.amountCents !== donation.amountCents) {
      this.logger.error(`Ignoring ${providerName} callback with an amount mismatch for donation ${donation.id}`);
      return { received: true, matched: false };
    }
    await this.prisma.webhookEvent.create({ data: { provider: providerName, externalId: result.externalId } });

    await this.prisma.paymentTransaction.create({
      data: { donationId: donation.id, provider: providerName, status: result.status, rawPayload: result.rawPayload as any },
    });

    const receiptNumber = result.status === 'SUCCEEDED' && !donation.receiptNumber ? this.generateReceiptNumber() : undefined;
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
    if (donation.status === 'SUCCEEDED') {
      throw new ConflictException('This donation is already marked as received');
    }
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

  /**
   * Refunds a succeeded donation, in full or in part. Delegates to the
   * provider — Stripe and PayPal support this automatically; M-Pesa and
   * Airtel Money throw a clear, actionable error explaining the manual
   * process instead, since their automated reversal APIs require elevated
   * permissions most integrations don't have.
   */
  async refund(donationId: string, amountCents: number | undefined, actingAdminId: string) {
    const donation = await this.prisma.donation.findUnique({ where: { id: donationId } });
    if (!donation) throw new NotFoundException('Donation not found');
    if (donation.status !== 'SUCCEEDED') {
      throw new ConflictException('Only a succeeded donation can be refunded');
    }

    const strategy = this.providers[donation.provider as PaymentProvider];
    if (!strategy.refund) {
      throw new BadRequestException(`${donation.provider} does not support automated refunds through this API.`);
    }

    const refundAmount = amountCents ?? donation.amountCents;
    if (refundAmount > donation.amountCents) {
      throw new BadRequestException('Refund amount cannot exceed the original donation amount');
    }

    const result = await strategy.refund(donation, refundAmount);

    await this.prisma.donation.update({
      where: { id: donationId },
      data: { status: refundAmount === donation.amountCents ? 'REFUNDED' : donation.status },
    });
    await this.audit.record({
      userId: actingAdminId,
      action: 'donation.refunded',
      entityType: 'Donation',
      entityId: donationId,
      metadata: { amountCents: refundAmount, providerRefundId: result.providerRefundId },
    });

    return result;
  }

  private generateReceiptNumber(): string {
    return `RCPT-${new Date().getFullYear()}-${randomBytes(5).toString('hex').toUpperCase()}`;
  }
}
