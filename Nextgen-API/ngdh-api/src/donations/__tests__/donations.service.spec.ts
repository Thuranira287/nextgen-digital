import { Test } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { DonationsService } from '../donations.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { ManualProvider } from '../providers/manual.provider';
import { MpesaProvider } from '../providers/mpesa.provider';
import { AirtelMoneyProvider } from '../providers/airtel-money.provider';
import { StripeProvider } from '../providers/stripe.provider';
import { PayPalProvider } from '../providers/paypal.provider';

describe('DonationsService', () => {
  let service: DonationsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      donation: { create: jest.fn(), update: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn() },
      webhookEvent: { findUnique: jest.fn(), create: jest.fn() },
      paymentTransaction: { create: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        DonationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { record: jest.fn() } },
        { provide: ManualProvider, useValue: { name: 'MANUAL', initiate: jest.fn().mockResolvedValue({ clientInstructions: { message: 'pending' } }) } },
        { provide: MpesaProvider, useValue: { name: 'MPESA', initiate: jest.fn(), refund: jest.fn().mockRejectedValue(new Error('manual reversal required')) } },
        { provide: AirtelMoneyProvider, useValue: { name: 'AIRTEL_MONEY', initiate: jest.fn() } },
        { provide: StripeProvider, useValue: { name: 'STRIPE', initiate: jest.fn(), refund: jest.fn().mockResolvedValue({ providerRefundId: 're_123', status: 'SUCCEEDED' }) } },
        { provide: PayPalProvider, useValue: { name: 'PAYPAL', initiate: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(DonationsService);
  });

  describe('create (idempotency)', () => {
    it('replays the existing donation instead of creating a duplicate when the same idempotency key is reused', async () => {
      prisma.donation.findFirst.mockResolvedValue({ id: 'd1', status: 'SUCCEEDED' });

      const result = await service.create(
        { donorEmail: 'a@example.com', amountCents: 2000, frequency: 'ONE_TIME' as any, provider: 'MANUAL' as any },
        undefined,
        'idem-key-123',
      );

      expect(result).toEqual({ donationId: 'd1', replayed: true, status: 'SUCCEEDED' });
      expect(prisma.donation.create).not.toHaveBeenCalled();
    });

    it('creates a new donation when no idempotency key has been seen before', async () => {
      prisma.donation.findFirst.mockResolvedValue(null);
      prisma.donation.create.mockResolvedValue({ id: 'd2', amountCents: 2000, provider: 'MANUAL' });

      const result: any = await service.create(
        { donorEmail: 'a@example.com', amountCents: 2000, frequency: 'ONE_TIME' as any, provider: 'MANUAL' as any },
        undefined,
        'idem-key-456',
      );

      expect(result.donationId).toBe('d2');
      expect(prisma.donation.create).toHaveBeenCalled();
    });

    it('never leaks a raw provider error message to the donor — only a generic, safe message', async () => {
      prisma.donation.findFirst.mockResolvedValue(null);
      prisma.donation.create.mockResolvedValue({ id: 'd3', provider: 'STRIPE' });
      prisma.donation.update.mockResolvedValue({});
      const stripeMock = (service as any).providers.STRIPE;
      stripeMock.initiate.mockRejectedValue(new Error('Stripe account 8f2a-xyz declined: insufficient_funds on card ending 4242'));

      await expect(
        service.create({ donorEmail: 'a@example.com', amountCents: 2000, frequency: 'ONE_TIME' as any, provider: 'STRIPE' as any }, undefined, undefined),
      ).rejects.toThrow(BadRequestException);

      try {
        await service.create({ donorEmail: 'a@example.com', amountCents: 2000, frequency: 'ONE_TIME' as any, provider: 'STRIPE' as any }, undefined, undefined);
      } catch (err: any) {
        expect(err.message).not.toContain('8f2a-xyz');
        expect(err.message).not.toContain('4242');
      }
    });
  });

  describe('refund', () => {
    it('refuses to refund a donation that has not succeeded', async () => {
      prisma.donation.findUnique.mockResolvedValue({ id: 'd1', status: 'PENDING', provider: 'STRIPE', amountCents: 2000 });
      await expect(service.refund('d1', undefined, 'admin1')).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses a refund amount greater than the original donation', async () => {
      prisma.donation.findUnique.mockResolvedValue({ id: 'd1', status: 'SUCCEEDED', provider: 'STRIPE', amountCents: 2000 });
      await expect(service.refund('d1', 5000, 'admin1')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('processes a real refund through a provider that supports it (Stripe)', async () => {
      prisma.donation.findUnique.mockResolvedValue({ id: 'd1', status: 'SUCCEEDED', provider: 'STRIPE', amountCents: 2000 });
      prisma.donation.update.mockResolvedValue({});

      const result = await service.refund('d1', undefined, 'admin1');

      expect(result.providerRefundId).toBe('re_123');
      expect(prisma.donation.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'REFUNDED' } }),
      );
    });

    it('surfaces a clear, actionable error for providers without automated refunds (M-Pesa)', async () => {
      prisma.donation.findUnique.mockResolvedValue({ id: 'd1', status: 'SUCCEEDED', provider: 'MPESA', amountCents: 2000 });
      await expect(service.refund('d1', undefined, 'admin1')).rejects.toThrow(/manual reversal required/);
    });

    it('does not mark an M-Pesa donation paid when the callback amount differs', async () => {
      prisma.webhookEvent.findUnique.mockResolvedValue(null);
      prisma.donation.findFirst.mockResolvedValue({
        id: 'd1',
        amountCents: 50000,
        provider: 'MPESA',
        providerRef: 'checkout-1',
        status: 'PENDING',
        receiptNumber: null,
      });
      (service as any).providers.MPESA.verifyAndParseWebhook = jest.fn().mockResolvedValue({
        externalId: 'checkout-1',
        donationProviderRef: 'checkout-1',
        status: 'SUCCEEDED',
        amountCents: 40000,
        rawPayload: {},
      });

      await expect(service.handleWebhook('MPESA' as any, Buffer.from('{}'), {})).resolves.toEqual({
        received: true,
        matched: false,
      });
      expect(prisma.donation.update).not.toHaveBeenCalled();
      expect(prisma.paymentTransaction.create).not.toHaveBeenCalled();
      expect(prisma.webhookEvent.create).not.toHaveBeenCalled();
    });
  });
});
