import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EmailMessage, EmailProviderStrategy } from './email-provider.interface';

@Injectable()
export class SmtpEmailProvider implements EmailProviderStrategy {
  private readonly logger = new Logger(SmtpEmailProvider.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private config: ConfigService) {}

  isConfigured(): boolean {
    return !!(this.config.get('SMTP_HOST') && this.config.get('SMTP_USER') && this.config.get('SMTP_PASS'));
  }

  private getTransporter(): nodemailer.Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: this.config.getOrThrow('SMTP_HOST'),
        port: Number(this.config.get('SMTP_PORT') ?? 587),
        secure: this.config.get('SMTP_SECURE') === 'true',
        auth: { user: this.config.getOrThrow('SMTP_USER'), pass: this.config.getOrThrow('SMTP_PASS') },
      });
    }
    return this.transporter;
  }

  async send(message: EmailMessage): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('SMTP is not configured — set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env');
    }
    const from = this.config.get('SMTP_FROM') ?? 'NextGen Digital Hub <no-reply@nextgendigitalhub.org>';
    try {
      await this.getTransporter().sendMail({ from, to: message.to, subject: message.subject, html: message.html });
    } catch (err) {
      this.logger.error(`Failed to send email to ${message.to}`, err as Error);
      throw err;
    }
  }
}
