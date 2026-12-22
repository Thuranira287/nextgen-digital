import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import { randomUUID, createHmac } from 'crypto';
import { InitiateResult, PaymentProviderStrategy, WebhookResult } from './payment-provider.interface';

/**
 * Airtel Money Collections API integration for Kenya. Distinct from M-Pesa's
 * Daraja API in both auth flow and payload shape, so it's implemented as
 * its own provider rather than reusing MpesaProvider.
 *
 * Requires AIRTEL_CLIENT_ID, AIRTEL_CLIENT_SECRET, AIRTEL_CALLBACK_URL, and
 * AIRTEL_WEBHOOK_SECRET — without them, initiate() throws rather than
 * silently pretending to charge someone.
 */
@Injectable()
export class AirtelMoneyProvider implements PaymentProviderStrategy {
  readonly name = 'AIRTEL_MONEY';
  private readonly logger = new Logger(AirtelMoneyProvider.name);
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private config: ConfigService) {}

  private get baseUrl() {
    return this.config.get('AIRTEL_ENV') === 'production'
      ? 'https://openapi.airtel.africa'
      : 'https://openapiuat.airtel.africa';
  }

  async initiate(donation: Donation, meta: { msisdn?: string }): Promise<InitiateResult> {
    const clientId = this.config.get('AIRTEL_CLIENT_ID');
    const clientSecret = this.config.get('AIRTEL_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      throw new Error('Airtel Money is not configured. Set AIRTEL_CLIENT_ID and AIRTEL_CLIENT_SECRET to enable it.');
    }
    if (!meta.msisdn) {
      throw new Error('A phone number is required to initiate an Airtel Money payment');
    }

    const token = await this.getAccessToken(clientId, clientSecret);
    const transactionRef = randomUUID();

    const res = await fetch(`${this.baseUrl}/merchant/v1/payments/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Country': 'KE',
        'X-Currency': 'KES',
      },
      body: JSON.stringify({
        reference: `NGDH-${donation.id.slice(0, 8)}`,
        subscriber: { country: 'KE', currency: 'KES', msisdn: meta.msisdn },
        transaction: { amount: Math.round(donation.amountCents / 100), country: 'KE', currency: 'KES', id: transactionRef },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Airtel Money payment request failed: ${res.status} ${body}`);
      throw new Error('Unable to initiate Airtel Money payment right now');
    }

    return {
      providerRef: transactionRef,
      clientInstructions: { message: 'Check your phone and approve the Airtel Money prompt to complete the donation.' },
    };
  }

  async verifyAndParseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult> {
    // Airtel signs callbacks with an HMAC-SHA256 over the raw body using a
    // shared secret configured in the Airtel developer portal.
    const secret = this.config.get('AIRTEL_WEBHOOK_SECRET');
    const signature = headers['x-signature'];
    if (!secret || !signature || Array.isArray(signature)) {
      throw new UnauthorizedException('Missing or unconfigured Airtel Money webhook signature');
    }
    const raw = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    const expected = createHmac('sha256', secret).update(raw).digest('hex');
    if (expected !== signature) {
      throw new UnauthorizedException('Invalid Airtel Money webhook signature');
    }

    const payload = JSON.parse(raw);
    const txn = payload?.transaction;
    if (!txn) throw new UnauthorizedException('Unrecognized Airtel Money callback shape');

    const succeeded = txn.status === 'TS' || txn.status === 'SUCCESS';
    return {
      externalId: String(txn.id),
      donationProviderRef: String(txn.id),
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      rawPayload: payload,
    };
  }

  /**
   * Airtel Money reversals require a separate B2C API product and elevated
   * merchant permissions most integrations don't have by default —
   * attempting to fake automated success here would be worse than
   * admitting it needs a human. Process manually via the Airtel Money
   * merchant portal and mark the donation reconciled in your records.
   */
  async refund(): Promise<never> {
    throw new Error(
      "Automated Airtel Money refunds require elevated merchant API access this integration doesn't have by default. Process this reversal manually via the Airtel Money merchant portal, then mark it in your records.",
    );
  }

  private async getAccessToken(clientId: string, clientSecret: string): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
      return this.cachedToken.value;
    }
    const res = await fetch(`${this.baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' }),
    });
    if (!res.ok) throw new Error('Failed to obtain Airtel Money access token');
    const data = (await res.json()) as { access_token: string; expires_in: number };
    this.cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
    return data.access_token;
  }
}
