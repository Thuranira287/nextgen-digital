import { IsEmail, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { CampaignAudience, Role } from '@prisma/client';

export class CreateCampaignDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsString() @MinLength(2) @MaxLength(200) subject!: string;
  @IsString() @MinLength(10) @MaxLength(100_000) bodyHtml!: string;
  @IsEnum(CampaignAudience) audience!: CampaignAudience;
  @IsOptional() @IsEnum(Role) audienceRole?: Role;
  @IsOptional() @IsUUID() audienceCourseId?: string;
}

export class UpdateCampaignDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) subject?: string;
  @IsOptional() @IsString() @MinLength(10) @MaxLength(100_000) bodyHtml?: string;
  @IsOptional() @IsEnum(CampaignAudience) audience?: CampaignAudience;
  @IsOptional() @IsEnum(Role) audienceRole?: Role;
  @IsOptional() @IsUUID() audienceCourseId?: string;
}

export class SendTestDto {
  @IsEmail() @MaxLength(254) email!: string;
}
