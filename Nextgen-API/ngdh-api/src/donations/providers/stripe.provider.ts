import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Donation } from '@prisma/client';
import Stripe from 'stripe';
import { InitiateResult, PaymentProviderStrategy, RefundResult, WebhookResult } from './payment-provider.interface';

/**
 * Stripe integration for card donations — one-time via PaymentIntents, and
 * recurring via Subscriptions for MONTHLY donations. NOT LIVE without
 * STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET set — initiate() throws
 * otherwise.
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

    if (donation.frequency === 'MONTHLY') {
      return this.initiateSubscription(stripe, donation);
    }

    const intent = await stripe.paymentIntents.create({
      amount: donation.amountCents,
      currency: donation.currency.toLowerCase(),
      receipt_email: donation.donorEmail,
      metadata: { donationId: donation.id },
      automatic_payment_methods: { enabled: true },
    });

    return {
      providerRef: intent.id,
      clientInstructions: { clientSecret: intent.client_secret, mode: 'payment' },
    };
  }

  /**
   * Recurring donations: creates (or reuses) a Stripe Customer for the
   * donor's email, then a Subscription billed monthly at the pledged
   * amount using inline price_data — no pre-created Price object needed
   * since the amount is donor-chosen rather than from a fixed catalogue.
   * Returns a client secret for the subscription's first PaymentIntent so
   * the frontend can collect payment details with the same Stripe.js flow
   * as a one-time donation.
   */
  private async initiateSubscription(stripe: Stripe, donation: Donation): Promise<InitiateResult> {
    const existingCustomers = await stripe.customers.list({ email: donation.donorEmail, limit: 1 });
    const customer = existingCustomers.data[0] ?? (await stripe.customers.create({ email: donation.donorEmail, name: donation.donorName ?? undefined }));

    // Subscription price_data needs an existing Product id (unlike a
    // PaymentIntent, which can take inline product_data) — reuse one
    // "Monthly Donation" product across all recurring donors rather than
    // creating a new Product per donation.
    const productId = await this.getOrCreateDonationProduct(stripe);

    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [
        {
          price_data: {
            currency: donation.currency.toLowerCase(),
            product: productId,
            unit_amount: donation.amountCents,
            recurring: { interval: 'month' },
          },
        },
      ],
      payment_behavior: 'default_incomplete',
      payment_settings: { save_default_payment_method: 'on_subscription' },
      expand: ['latest_invoice.payment_intent'],
      metadata: { donationId: donation.id },
    });

    const invoice = subscription.latest_invoice as Stripe.Invoice;
    const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent;

    return {
      providerRef: subscription.id,
      clientInstructions: { clientSecret: paymentIntent.client_secret, mode: 'subscription' },
    };
  }

  private async getOrCreateDonationProduct(stripe: Stripe): Promise<string> {
    const existing = await stripe.products.search({ query: "name:'Monthly Donation' AND active:'true'" });
    if (existing.data[0]) return existing.data[0].id;
    const product = await stripe.products.create({ name: 'Monthly Donation', description: 'Recurring monthly donation to NextGen Digital Hub' });
    return product.id;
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

    // Subscriptions confirm payment via invoice.payment_succeeded rather
    // than payment_intent.succeeded — handle both so monthly and one-time
    // donations both reconcile correctly.
    const relevantTypes: Record<string, 'SUCCEEDED' | 'FAILED'> = {
      'payment_intent.succeeded': 'SUCCEEDED',
      'payment_intent.payment_failed': 'FAILED',
      'invoice.payment_succeeded': 'SUCCEEDED',
      'invoice.payment_failed': 'FAILED',
    };

    const status = relevantTypes[event.type];
    if (!status) {
      // Acknowledge but ignore event types we don't act on.
      return { externalId: event.id, donationProviderRef: 'ignored', status: 'FAILED', rawPayload: event };
    }

    let donationProviderRef: string;
    if (event.type.startsWith('invoice.')) {
      const invoice = event.data.object as Stripe.Invoice;
      donationProviderRef = String(invoice.subscription);
    } else {
      const intent = event.data.object as Stripe.PaymentIntent;
      donationProviderRef = intent.id;
    }

    return { externalId: event.id, donationProviderRef, status, rawPayload: event };
  }

  async refund(donation: Donation, amountCents: number): Promise<RefundResult> {
    const stripe = this.getClient();
    if (!donation.providerRef) throw new Error('Donation has no Stripe reference to refund');

    const refund = await stripe.refunds.create({
      payment_intent: donation.providerRef.startsWith('pi_') ? donation.providerRef : undefined,
      amount: amountCents,
    });
    return { providerRefundId: refund.id, status: refund.status === 'succeeded' ? 'SUCCEEDED' : 'PENDING' };
  }
}
