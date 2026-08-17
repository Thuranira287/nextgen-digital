import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DonationFrequency, PaymentProvider } from '@prisma/client';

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
  @Min(100) // KES 1.00 minimum
  @Max(500_000_00) // sanity ceiling — KES 500,000
  amountCents!: number;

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
