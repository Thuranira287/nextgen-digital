import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ConsoleEmailProvider } from './console-email.provider';
import { ResendEmailProvider } from './resend-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

export const EMAIL_PROVIDER = 'EMAIL_PROVIDER';

@Module({
  imports: [ConfigModule],
  providers: [
    ConsoleEmailProvider,
    ResendEmailProvider,
    SmtpEmailProvider,
    {
      provide: EMAIL_PROVIDER,
      inject: [ConfigService, ResendEmailProvider, SmtpEmailProvider, ConsoleEmailProvider],
      useFactory: (
        config: ConfigService,
        resend: ResendEmailProvider,
        smtp: SmtpEmailProvider,
        console_: ConsoleEmailProvider,
      ) => {
        const selected = config.get<string>('EMAIL_PROVIDER')?.trim().toLowerCase();
        if (selected === 'resend') {
          if (!resend.isConfigured()) throw new Error('EMAIL_PROVIDER=resend requires RESEND_API_KEY and EMAIL_SENDER');
          return resend;
        }
        if (selected === 'smtp') {
          if (!smtp.isConfigured()) throw new Error('EMAIL_PROVIDER=smtp requires SMTP_HOST, SMTP_USER, and SMTP_PASS');
          return smtp;
        }
        if (selected === 'console') return console_;
        if (selected) throw new Error('EMAIL_PROVIDER must be resend, smtp, or console');
        if (resend.isConfigured()) return resend;
        if (smtp.isConfigured()) return smtp;
        return console_;
      },
    },
  ],
  exports: [EMAIL_PROVIDER],
})
export class EmailModule {}
