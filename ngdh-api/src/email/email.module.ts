import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ConsoleEmailProvider } from './console-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

export const EMAIL_PROVIDER = 'EMAIL_PROVIDER';

@Module({
  imports: [ConfigModule],
  providers: [
    ConsoleEmailProvider,
    SmtpEmailProvider,
    {
      provide: EMAIL_PROVIDER,
      inject: [ConfigService, SmtpEmailProvider, ConsoleEmailProvider],
      useFactory: (config: ConfigService, smtp: SmtpEmailProvider, console_: ConsoleEmailProvider) =>
        smtp.isConfigured() ? smtp : console_,
    },
  ],
  exports: [EMAIL_PROVIDER],
})
export class EmailModule {}
