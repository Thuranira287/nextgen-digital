import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { VolunteerRole, ApplicationStatus } from '@prisma/client';

export class CreateVolunteerApplicationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(7)
  @MaxLength(20)
  phone!: string;

  @IsEnum(VolunteerRole)
  role!: VolunteerRole;

  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  skills!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  availability?: string;
}

export class UpdateApplicationStatusDto {
  @IsEnum(ApplicationStatus)
  status!: ApplicationStatus;
}
