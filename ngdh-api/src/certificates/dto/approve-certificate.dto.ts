import { IsString, MaxLength, MinLength } from 'class-validator';

export class ApproveCertificateDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  signatoryName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  signatoryTitle!: string;
}
