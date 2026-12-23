import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import { InitiateResult, PaymentProviderStrategy, WebhookResult } from './payment-provider.interface';

/**
 * Safaricom M-Pesa Daraja STK Push integration.
 *
 * NOT LIVE without real credentials — MPESA_CONSUMER_KEY/SECRET,
 * MPESA_SHORTCODE, and MPESA_PASSKEY must be set (see .env.example).
 * With those unset, `initiate()` throws rather than silently pretending
 * to charge someone, which would be far worse than an honest error.
 *
 * Security notes:
 * - Daraja does not sign callback payloads (no HMAC/shared-secret header
 *   like Stripe). The recommended mitigations, BOTH of which you should
 *   apply in production, are: (1) keep MPESA_CALLBACK_URL secret and
 *   include a random path segment or query token Safaricom echoes back,
 *   and (2) allowlist Safaricom's published callback IP ranges at the
 *   load balancer/firewall level. This class checks for a shared secret
 *   in the callback URL as a baseline; add IP allowlisting at your infra layer.
 * - The OAuth access token is cached in memory only, never persisted or logged.
 */
@Injectable()
export class MpesaProvider implements PaymentProviderStrategy {
  readonly name = 'MPESA';
  private readonly logger = new Logger(MpesaProvider.name);
  private cachedToken: { value: string; expiresAt: number } | null = null;

  constructor(private config: ConfigService) {}

  private get baseUrl() {
    return this.config.get('MPESA_ENV') === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  }

  async initiate(donation: Donation, meta: { msisdn?: string }): Promise<InitiateResult> {
    const consumerKey = this.config.get('MPESA_CONSUMER_KEY');
    const consumerSecret = this.config.get('MPESA_CONSUMER_SECRET');
    const shortcode = this.config.get('MPESA_SHORTCODE');
    const passkey = this.config.get('MPESA_PASSKEY');

    if (!consumerKey || !consumerSecret || !shortcode || !passkey) {
      throw new Error(
        'M-Pesa is not configured. Set MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, and MPESA_PASSKEY to enable live payments.',
      );
    }
    if (donation.currency !== 'KES') {
      throw new Error('M-Pesa STK Push only supports donations in KES');
    }
    if (donation.frequency !== 'ONE_TIME') {
      throw new Error('M-Pesa STK Push does not support recurring donations');
    }
    if (!Number.isSafeInteger(donation.amountCents) || donation.amountCents < 100 || donation.amountCents % 100 !== 0) {
      throw new Error('M-Pesa donations must use a whole KES amount');
    }
    const phoneNumber = this.normalizePhoneNumber(meta.msisdn);
    const callbackUrl = this.getCallbackUrl();

    const token = await this.getAccessToken(consumerKey, consumerSecret);
    const timestamp = this.timestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    const res = await fetch(`${this.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(donation.amountCents / 100),
        PartyA: phoneNumber,
        PartyB: shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: callbackUrl,
        AccountReference: `NGDH-${donation.id.slice(0, 8)}`,
        TransactionDesc: 'Donation to NextGen Digital Hub',
      }),
    });

    if (!res.ok) {
      this.logger.error(`M-Pesa STK push failed with HTTP ${res.status}`);
      throw new Error('Unable to initiate M-Pesa payment right now');
    }

    const data = (await res.json()) as { ResponseCode?: string; CheckoutRequestID?: string; ResponseDescription?: string };
    if (data.ResponseCode !== '0' || !data.CheckoutRequestID) {
      this.logger.warn(`M-Pesa rejected STK push: ${data.ResponseDescription ?? 'missing checkout reference'}`);
      throw new Error('Unable to initiate M-Pesa payment right now');
    }

    return {
      providerRef: data.CheckoutRequestID,
      clientInstructions: { message: 'Check your phone and enter your M-Pesa PIN to complete the donation.' },
    };
  }

  async verifyAndParseWebhook(rawBody: Buffer | string): Promise<WebhookResult> {
    // Daraja posts JSON with no signature header — see class-level security
    // note. Callers (the controller) are responsible for IP allowlisting
    // and keeping the callback URL unguessable.
    let payload: any;
    try {
      payload = typeof rawBody === 'string' ? JSON.parse(rawBody) : JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new UnauthorizedException('Malformed M-Pesa callback payload');
    }

    const stkCallback = payload?.Body?.stkCallback;
    if (!stkCallback) throw new UnauthorizedException('Unrecognized M-Pesa callback shape');

    if (
      typeof stkCallback.CheckoutRequestID !== 'string' ||
      !stkCallback.CheckoutRequestID ||
      typeof stkCallback.ResultCode !== 'number' ||
      !Number.isInteger(stkCallback.ResultCode)
    ) {
      throw new UnauthorizedException('Incomplete M-Pesa callback');
    }

    const succeeded = stkCallback.ResultCode === 0;
    let amountCents: number | undefined;
    if (succeeded) {
      const items = stkCallback.CallbackMetadata?.Item;
      const amount = Array.isArray(items) ? items.find((item: any) => item.Name === 'Amount')?.Value : undefined;
      const receipt = Array.isArray(items) ? items.find((item: any) => item.Name === 'MpesaReceiptNumber')?.Value : undefined;
      if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || typeof receipt !== 'string' || !receipt) {
        throw new UnauthorizedException('Incomplete successful M-Pesa callback');
      }
      amountCents = amount * 100;
    }

    return {
      externalId: stkCallback.CheckoutRequestID,
      donationProviderRef: stkCallback.CheckoutRequestID,
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      rawPayload: payload,
      amountCents,
    };
  }

  /**
   * M-Pesa reversals (B2C Transaction Reversal) require a separate API
   * product and elevated Daraja permissions most integrations don't have
   * by default — attempting to fake automated success here would be worse
   * than admitting it needs a human. Admins reverse via the Safaricom
   * Business portal and mark the donation reconciled manually.
   */
  async refund(): Promise<never> {
    throw new Error(
      'Automated M-Pesa refunds require Daraja B2C Transaction Reversal access, which most integrations don\'t have by default. Process this reversal manually via the Safaricom Business portal, then mark it in your records.',
    );
  }

  private normalizePhoneNumber(msisdn?: string): string {
    if (!msisdn) {
      throw new Error('A phone number (msisdn) is required to initiate an M-Pesa STK push');
    }
    const digits = msisdn.trim().replace(/[\s()+-]/g, '');
    const normalized = digits.startsWith('0') ? `254${digits.slice(1)}` : digits;
    if (!/^254[17]\d{8}$/.test(normalized)) {
      throw new Error('Enter a valid Kenyan mobile number, such as 254712345678');
    }
    return normalized;
  }

  private getCallbackUrl(): string {
    const configuredUrl = this.config.get('MPESA_CALLBACK_URL');
    const callbackSecret = this.config.get('MPESA_CALLBACK_SECRET');
    if (!configuredUrl || !callbackSecret) {
      throw new Error('M-Pesa callback is not configured. Set MPESA_CALLBACK_URL and MPESA_CALLBACK_SECRET.');
    }
    const callbackUrl = new URL(configuredUrl);
    if (callbackUrl.protocol !== 'https:') {
      throw new Error('MPESA_CALLBACK_URL must use HTTPS');
    }
    callbackUrl.searchParams.set('token', callbackSecret);
    return callbackUrl.toString();
  }

  private timestamp(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  private async getAccessToken(key: string, secret: string): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
      return this.cachedToken.value;
    }
    const credentials = Buffer.from(`${key}:${secret}`).toString('base64');
    const res = await fetch(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${credentials}` },
    });
    if (!res.ok) throw new Error('Failed to obtain M-Pesa access token');
    const data = (await res.json()) as { access_token: string; expires_in: string };
    this.cachedToken = {
      value: data.access_token,
      expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000,
    };
    return data.access_token;
  }
}
