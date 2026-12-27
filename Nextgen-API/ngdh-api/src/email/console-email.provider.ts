import { Injectable, Logger } from '@nestjs/common';
import { EmailMessage, EmailProviderStrategy } from './email-provider.interface';

/**
 * Default provider until a real email provider is configured. Logs the
 * email instead of sending it — same honest pattern as ManualProvider for
 * payments: no fake "sent successfully" when nothing left the server.
 */
@Injectable()
export class ConsoleEmailProvider implements EmailProviderStrategy {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  async send(message: EmailMessage): Promise<void> {
    this.logger.warn(
      `Email is not configured — email NOT sent. Set EMAIL_PROVIDER/RESEND_API_KEY/EMAIL_SENDER or SMTP settings to enable delivery.\n` +
        `  To: ${message.to}\n  Subject: ${message.subject}\n  (${message.html.length} chars of HTML body)`,
    );
  }
}
