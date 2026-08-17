import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import Stripe from 'stripe';
import { InitiateResult, PaymentProviderStrategy, WebhookResult } from './payment-provider.interface';

/**
 * Stripe integration for card donations. NOT LIVE without STRIPE_SECRET_KEY
 * and STRIPE_WEBHOOK_SECRET set — initiate() throws otherwise.
 *
 * Security: every webhook is verified via Stripe's signature scheme
 * (`stripe-signature` header + STRIPE_WEBHOOK_SECRET) using Stripe's own
 * constant-time verification — a payload is NEVER trusted without this
 * passing first. This is why the controller must pass the RAW request
 * body (not JSON-parsed) into verifyAndParseWebhook.
 */
@Injectable()
export class StripeProvider implements PaymentProviderStrategy {
  readonly name = 'STRIPE';
  private client: Stripe | null = null;

  constructor(private config: ConfigService) {}

  private getClient(): Stripe {
    const secretKey = this.config.get('STRIPE_SECRET_KEY');
    if (!secretKey) {
      throw new Error('Stripe is not configured. Set STRIPE_SECRET_KEY to enable card donations.');
    }
    if (!this.client) {
      this.client = new Stripe(secretKey, { apiVersion: '2025-02-24.acacia' });
    }
    return this.client;
  }

  async initiate(donation: Donation): Promise<InitiateResult> {
    const stripe = this.getClient();
    const intent = await stripe.paymentIntents.create({
      amount: donation.amountCents,
      currency: donation.currency.toLowerCase(),
      receipt_email: donation.donorEmail,
      metadata: { donationId: donation.id },
      automatic_payment_methods: { enabled: true },
    });

    return {
      providerRef: intent.id,
      clientInstructions: { clientSecret: intent.client_secret },
    };
  }

  async verifyAndParseWebhook(
    rawBody: Buffer | string,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<WebhookResult> {
    const stripe = this.getClient();
    const webhookSecret = this.config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');
    const signature = headers['stripe-signature'];

    if (!signature || Array.isArray(signature)) {
      throw new UnauthorizedException('Missing Stripe signature header');
    }

    let event: Stripe.Event;
    try {
      // constructEvent throws if the signature doesn't match — this is the
      // entire trust boundary for the webhook.
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } catch (err) {
      throw new UnauthorizedException('Invalid Stripe webhook signature');
    }

    const intent = event.data.object as Stripe.PaymentIntent;
    const succeeded = event.type === 'payment_intent.succeeded';
    const failed = event.type === 'payment_intent.payment_failed';

    if (!succeeded && !failed) {
      // Acknowledge but ignore event types we don't act on (e.g. charge.updated).
      return { externalId: event.id, donationProviderRef: intent?.id ?? 'unknown', status: 'FAILED', rawPayload: event };
    }

    return {
      externalId: event.id,
      donationProviderRef: intent.id,
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      rawPayload: event,
    };
  }
}
