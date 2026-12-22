import { IsEmail, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class WebAuthnLoginOptionsDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class WebAuthnRegisterVerifyDto {
  @IsObject()
  response!: object;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceName?: string;
}

export class WebAuthnLoginVerifyDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsObject()
  response!: object;
}
