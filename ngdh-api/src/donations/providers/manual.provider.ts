import { Injectable } from '@nestjs/common';
import { Donation } from '@prisma/client';
import { InitiateResult, PaymentProviderStrategy, WebhookResult } from './payment-provider.interface';

/**
 * Default provider used until real gateway credentials are configured.
 * "Initiating" a manual donation simply records intent — an admin later
 * reconciles it by hand (e.g. against a bank statement) and marks it
 * succeeded via the admin API. No money moves through this code path,
 * which is exactly why it's safe as the default.
 */
@Injectable()
export class ManualProvider implements PaymentProviderStrategy {
  readonly name = 'MANUAL';

  async initiate(_donation: Donation): Promise<InitiateResult> {
    return {
      clientInstructions: {
        message:
          'This donation has been recorded as pending. Our team will follow up with bank/paybill details and a receipt once received.',
      },
    };
  }

  async verifyAndParseWebhook(): Promise<WebhookResult> {
    throw new Error('The manual provider has no webhook — reconcile via the admin API instead.');
  }
}
