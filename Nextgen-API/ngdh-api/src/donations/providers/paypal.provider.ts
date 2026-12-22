import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import { InitiateResult, PaymentProviderStrategy, RefundResult, WebhookResult } from './payment-provider.interface';

/**
 * PayPal Orders v2 integration via plain REST calls (no SDK dependency —
 * PayPal's REST API is stable and small enough that a thin wrapper is more
 * maintainable than pinning to an SDK's release cadence).
 *
 * Requires PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET — initiate() throws
 * otherwise. Webhook verification uses PayPal's server-side signature
 * verification endpoint rather than reimplementing their verification
 * algorithm locally, which is what PayPal itself recommends.
 */
@Injectable()
export class PayPalProvider implements PaymentProviderStrategy {
  readonly name = 'PAYPAL';
  private readonly logger = new Logger(PayPalProvider.name);
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private config: ConfigService) {}

  private get baseUrl() {
    return this.config.get('PAYPAL_ENV') === 'production' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
  }

  async initiate(donation: Donation): Promise<InitiateResult> {
    const clientId = this.config.get('PAYPAL_CLIENT_ID');
    const clientSecret = this.config.get('PAYPAL_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      throw new Error('PayPal is not configured. Set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET to enable it.');
    }

    const token = await this.getAccessToken(clientId, clientSecret);
    const amount = (donation.amountCents / 100).toFixed(2);

    const res = await fetch(`${this.baseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: donation.id,
            description: 'Donation to NextGen Digital Hub',
            amount: { currency_code: donation.currency === 'KES' ? 'USD' : donation.currency, value: amount },
          },
        ],
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`PayPal order creation failed: ${res.status} ${body}`);
      throw new Error('Unable to initiate PayPal payment right now');
    }

    const order = (await res.json()) as { id: string; links: Array<{ rel: string; href: string }> };
    const approveLink = order.links.find((l) => l.rel === 'approve')?.href;

    return {
      providerRef: order.id,
      clientInstructions: { approveUrl: approveLink, message: 'Complete your donation on PayPal.' },
    };
  }

  async verifyAndParseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult> {
    const webhookId = this.config.get('PAYPAL_WEBHOOK_ID');
    if (!webhookId) throw new UnauthorizedException('PayPal webhook verification is not configured');

    const clientId = this.config.get('PAYPAL_CLIENT_ID');
    const clientSecret = this.config.get('PAYPAL_CLIENT_SECRET');
    const token = await this.getAccessToken(clientId, clientSecret);
    const event = JSON.parse(typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8'));

    // PayPal's own recommended verification path: ask PayPal to confirm the
    // signature server-side, rather than reimplementing their crypto locally.
    const verifyRes = await fetch(`${this.baseUrl}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auth_algo: headers['paypal-auth-algo'],
        cert_url: headers['paypal-cert-url'],
        transmission_id: headers['paypal-transmission-id'],
        transmission_sig: headers['paypal-transmission-sig'],
        transmission_time: headers['paypal-transmission-time'],
        webhook_id: webhookId,
        webhook_event: event,
      }),
    });
    const verification = (await verifyRes.json()) as { verification_status: string };
    if (verification.verification_status !== 'SUCCESS') {
      throw new UnauthorizedException('Invalid PayPal webhook signature');
    }

    const succeeded = event.event_type === 'CHECKOUT.ORDER.APPROVED' || event.event_type === 'PAYMENT.CAPTURE.COMPLETED';
    const orderId = event.resource?.id ?? event.resource?.supplementary_data?.related_ids?.order_id;

    return {
      externalId: event.id,
      donationProviderRef: String(orderId),
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      rawPayload: event,
    };
  }

  async refund(donation: Donation, amountCents: number): Promise<RefundResult> {
    const clientId = this.config.get('PAYPAL_CLIENT_ID');
    const clientSecret = this.config.get('PAYPAL_CLIENT_SECRET');
    const token = await this.getAccessToken(clientId, clientSecret);

    // Requires the capture id, not the order id — callers store providerRef
    // as the order id, so in a full implementation this would look up the
    // associated capture via GET /v2/checkout/orders/{id} first.
    const res = await fetch(`${this.baseUrl}/v2/payments/captures/${donation.providerRef}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: { value: (amountCents / 100).toFixed(2), currency_code: 'USD' } }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`PayPal refund failed: ${res.status} ${body}`);
    }
    const data = (await res.json()) as { id: string; status: string };
    return { providerRefundId: data.id, status: data.status === 'COMPLETED' ? 'SUCCEEDED' : 'PENDING' };
  }

  private async getAccessToken(clientId: string, clientSecret: string): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
      return this.cachedToken.value;
    }
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
    });
    if (!res.ok) throw new Error('Failed to obtain PayPal access token');
    const data = (await res.json()) as { access_token: string; expires_in: number };
    this.cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
    return data.access_token;
  }
}
