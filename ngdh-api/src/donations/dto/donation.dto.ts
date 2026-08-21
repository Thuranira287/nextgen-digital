import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DonationFrequency, PaymentProvider } from '@prisma/client';

export enum DonationCurrency {
  KES = 'KES',
  USD = 'USD',
}

export class CreateDonationDto {
  @IsEmail()
  @MaxLength(254)
  donorEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  donorName?: string;

  // Amount is captured in the smallest currency unit (cents) to avoid
  // floating-point rounding errors anywhere in the money path.
  @IsInt()
  @Min(100) // smallest unit minimum — KES 1.00 or USD 1.00
  @Max(500_000_00) // sanity ceiling
  amountCents!: number;

  @IsOptional()
  @IsEnum(DonationCurrency)
  currency?: DonationCurrency;

  @IsEnum(DonationFrequency)
  frequency!: DonationFrequency;

  @IsEnum(PaymentProvider)
  provider!: PaymentProvider;

  @IsOptional()
  @IsBoolean()
  isAnonymousPublic?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  msisdn?: string; // phone number for M-Pesa/Airtel STK push, E.164-ish
}
