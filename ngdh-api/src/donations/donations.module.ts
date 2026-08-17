import { Module } from '@nestjs/common';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';
import { ManualProvider } from './providers/manual.provider';
import { MpesaProvider } from './providers/mpesa.provider';
import { StripeProvider } from './providers/stripe.provider';

@Module({
  controllers: [DonationsController],
  providers: [DonationsService, ManualProvider, MpesaProvider, StripeProvider],
})
export class DonationsModule {}
