import { Injectable, Logger } from '@nestjs/common';
import { EmailMessage, EmailProviderStrategy } from './email-provider.interface';

/**
 * Default provider until real SMTP credentials are configured. Logs the
 * email instead of sending it — same honest pattern as ManualProvider for
 * payments: no fake "sent successfully" when nothing left the server.
 */
@Injectable()
export class ConsoleEmailProvider implements EmailProviderStrategy {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  async send(message: EmailMessage): Promise<void> {
    this.logger.warn(
      `SMTP is not configured — email NOT sent. Set SMTP_HOST/SMTP_USER/SMTP_PASS in .env to enable real delivery.\n` +
        `  To: ${message.to}\n  Subject: ${message.subject}\n  (${message.html.length} chars of HTML body)`,
    );
  }
}
