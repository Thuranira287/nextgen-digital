import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateSettingDto {
  @IsNotEmpty()
  value: unknown;
}

export class SettingKeyParam {
  @IsString()
  key!: string;
}
