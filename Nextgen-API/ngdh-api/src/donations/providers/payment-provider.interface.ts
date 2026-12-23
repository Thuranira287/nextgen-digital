import { Donation } from '@prisma/client';

export interface InitiateResult {
  /** Provider-side reference to store against the donation for reconciliation. */
  providerRef?: string;
  /** Anything the client needs to complete payment (e.g. a Stripe client secret, or "check your phone" for STK push). */
  clientInstructions?: Record<string, unknown>;
}

export interface WebhookResult {
  externalId: string; // provider's unique event id — used for idempotency
  donationProviderRef: string; // maps back to Donation.providerRef or a lookup key
  status: 'SUCCEEDED' | 'FAILED';
  rawPayload: unknown;
  /** Amount in the donation's smallest currency unit, when supplied by the provider. */
  amountCents?: number;
}

export interface RefundResult {
  providerRefundId: string;
  status: 'SUCCEEDED' | 'PENDING';
}

/**
 * Every payment provider integration implements this contract. This keeps
 * DonationsService and the webhook controller provider-agnostic: adding a
 * new gateway means writing one class, not touching business logic.
 */
export interface PaymentProviderStrategy {
  readonly name: string;

  /** Kick off a charge (STK push, PaymentIntent, redirect URL, subscription, etc). */
  initiate(donation: Donation, meta: { msisdn?: string }): Promise<InitiateResult>;

  /**
   * Verify the webhook's authenticity (signature/HMAC check) BEFORE trusting
   * its contents, then normalize it into a WebhookResult. Must throw if the
   * signature is invalid — callers must never process an unverified payload.
   */
  verifyAndParseWebhook(rawBody: Buffer | string, headers: Record<string, string | string[] | undefined>): Promise<WebhookResult>;

  /**
   * Reverses a completed charge. Optional: not every provider supports a
   * fully automated refund (M-Pesa/Airtel B2C reversal requires elevated
   * API permissions most integrations don't have by default) — those
   * providers should throw a clear, actionable error rather than silently
   * no-op, so an admin knows to process it manually instead.
   */
  refund?(donation: Donation, amountCents: number): Promise<RefundResult>;
}
