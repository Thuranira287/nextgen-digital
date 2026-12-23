import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import { MpesaProvider } from '../mpesa.provider';

describe('MpesaProvider', () => {
  const configValues: Record<string, string> = {
    MPESA_CONSUMER_KEY: 'consumer-key',
    MPESA_CONSUMER_SECRET: 'consumer-secret',
    MPESA_SHORTCODE: '123456',
    MPESA_PASSKEY: 'passkey',
    MPESA_CALLBACK_URL: 'https://example.test/v1/donations/webhooks/mpesa',
    MPESA_CALLBACK_SECRET: 'callback-secret',
    MPESA_ENV: 'sandbox',
  };
  let fetchMock: jest.Mock;
  let provider: MpesaProvider;
  const originalFetch = global.fetch;

  const donation = {
    id: 'donation-12345678',
    amountCents: 50000,
    currency: 'KES',
    frequency: 'ONE_TIME',
  } as Donation;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as any;
    provider = new MpesaProvider({
      get: (key: string) => configValues[key],
    } as ConfigService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('starts an STK push using the configured callback secret and normalized Kenyan phone', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: 'oauth-token', expires_in: '3600' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ResponseCode: '0', CheckoutRequestID: 'ws_CO_123' }) });

    const result = await provider.initiate(donation, { msisdn: '+254 712 345 678' });

    expect(result.providerRef).toBe('ws_CO_123');
    const request = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(request.PhoneNumber).toBe('254712345678');
    expect(request.PartyA).toBe('254712345678');
    expect(request.Amount).toBe(500);
    expect(request.CallBackURL).toBe(
      'https://example.test/v1/donations/webhooks/mpesa?token=callback-secret',
    );
  });

  it('rejects unsupported donation types and malformed phone numbers before calling Daraja', async () => {
    await expect(provider.initiate({ ...donation, currency: 'USD' } as Donation, { msisdn: '0712345678' }))
      .rejects.toThrow(/only supports donations in KES/);
    await expect(provider.initiate({ ...donation, frequency: 'MONTHLY' } as Donation, { msisdn: '0712345678' }))
      .rejects.toThrow(/does not support recurring donations/);
    await expect(provider.initiate(donation, { msisdn: '123' })).rejects.toThrow(/valid Kenyan mobile number/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects Daraja HTTP-200 responses without a successful checkout request id', async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ access_token: 'oauth-token', expires_in: '3600' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ResponseCode: '1', ResponseDescription: 'Rejected' }) });

    await expect(provider.initiate(donation, { msisdn: '0712345678' })).rejects.toThrow(/Unable to initiate/);
  });

  it('parses successful callbacks with amount for donation reconciliation', async () => {
    const result = await provider.verifyAndParseWebhook(JSON.stringify({
      Body: {
        stkCallback: {
          CheckoutRequestID: 'ws_CO_123',
          ResultCode: 0,
          CallbackMetadata: { Item: [
            { Name: 'Amount', Value: 500 },
            { Name: 'MpesaReceiptNumber', Value: 'QGH123ABC' },
          ] },
        },
      },
    }));

    expect(result).toMatchObject({
      externalId: 'ws_CO_123',
      donationProviderRef: 'ws_CO_123',
      status: 'SUCCEEDED',
      amountCents: 50000,
    });
  });

  it('rejects successful callbacks without receipt metadata', async () => {
    await expect(provider.verifyAndParseWebhook(JSON.stringify({
      Body: { stkCallback: { CheckoutRequestID: 'ws_CO_123', ResultCode: 0, CallbackMetadata: { Item: [] } } },
    }))).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
