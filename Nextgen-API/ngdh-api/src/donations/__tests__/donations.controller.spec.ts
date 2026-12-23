import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '@prisma/client';
import { DonationsController } from '../donations.controller';
import { DonationsService } from '../donations.service';

describe('DonationsController M-Pesa callback authentication', () => {
  let controller: DonationsController;
  let donations: { handleWebhook: jest.Mock };

  beforeEach(() => {
    donations = { handleWebhook: jest.fn().mockResolvedValue({ received: true }) };
    controller = new DonationsController(
      donations as unknown as DonationsService,
      { get: () => 'callback-secret' } as unknown as ConfigService,
    );
  });

  it('rejects callbacks with a missing or incorrect shared token', async () => {
    const request = { query: {}, body: {} };
    await expect(controller.webhook(PaymentProvider.MPESA, request as any, {}))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(controller.webhook(PaymentProvider.MPESA, { ...request, query: { token: 'wrong' } } as any, {}))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(donations.handleWebhook).not.toHaveBeenCalled();
  });

  it('forwards callbacks with the configured shared token', async () => {
    const request = { query: { token: 'callback-secret' }, body: { Body: {} } };
    await controller.webhook(PaymentProvider.MPESA, request as any, {});
    expect(donations.handleWebhook).toHaveBeenCalledWith(
      PaymentProvider.MPESA,
      Buffer.from(JSON.stringify(request.body)),
      {},
    );
  });
});
