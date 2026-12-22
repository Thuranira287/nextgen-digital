import { Module } from '@nestjs/common';
import { DonationsController } from './donations.controller';
import { DonationsService } from './donations.service';
import { ManualProvider } from './providers/manual.provider';
import { MpesaProvider } from './providers/mpesa.provider';
import { AirtelMoneyProvider } from './providers/airtel-money.provider';
import { StripeProvider } from './providers/stripe.provider';
import { PayPalProvider } from './providers/paypal.provider';

@Module({
  controllers: [DonationsController],
  providers: [DonationsService, ManualProvider, MpesaProvider, AirtelMoneyProvider, StripeProvider, PayPalProvider],
})
export class DonationsModule {}
