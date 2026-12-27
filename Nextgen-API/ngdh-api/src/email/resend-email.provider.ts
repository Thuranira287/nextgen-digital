import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailMessage, EmailProviderStrategy } from './email-provider.interface';

@Injectable()
export class ResendEmailProvider implements EmailProviderStrategy {
  private readonly logger = new Logger(ResendEmailProvider.name);

  constructor(private config: ConfigService) {}

  isConfigured(): boolean {
    return !!(this.config.get('RESEND_API_KEY') && this.config.get('EMAIL_SENDER'));
  }

  async send(message: EmailMessage): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Resend is not configured — set RESEND_API_KEY and EMAIL_SENDER');
    }

    let response: Response;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.getOrThrow('RESEND_API_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.config.getOrThrow('EMAIL_SENDER'),
          to: [message.to],
          subject: message.subject,
          html: message.html,
        }),
      });
    } catch (error) {
      this.logger.error('Resend email request failed', error instanceof Error ? error : undefined);
      throw error;
    }

    if (!response.ok) {
      const details = (await response.text()).slice(0, 500);
      const error = new Error(`Resend email delivery failed (HTTP ${response.status})`);
      this.logger.error(`${error.message}: ${details}`, error);
      throw error;
    }
  }
}
