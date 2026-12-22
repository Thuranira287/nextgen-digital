import { IsString, Length } from 'class-validator';

export class VerifyMfaSetupDto {
  @IsString()
  @Length(6, 6)
  code!: string;
}

export class MfaChallengeDto {
  @IsString()
  challengeToken!: string;

  @IsString()
  @Length(6, 10) // 6-digit TOTP code, or a longer recovery code
  code!: string;
}

export class DisableMfaDto {
  @IsString()
  password!: string;
}
