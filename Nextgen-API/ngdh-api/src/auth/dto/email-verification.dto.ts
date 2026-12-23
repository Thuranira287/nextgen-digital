import { IsEmail, IsString, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @IsString()
  @MinLength(32)
  token!: string;
}

export class ResendEmailVerificationDto {
  @IsEmail({}, { message: 'A valid email address is required' })
  email!: string;
}
