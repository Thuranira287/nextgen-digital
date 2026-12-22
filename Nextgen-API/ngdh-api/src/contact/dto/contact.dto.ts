import { IsEmail, IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { ContactSubject, MessageStatus } from '@prisma/client';

export class CreateContactMessageDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsEnum(ContactSubject)
  subject!: ContactSubject;

  @IsString()
  @MinLength(5)
  @MaxLength(4000)
  message!: string;
}

export class UpdateContactStatusDto {
  @IsEnum(MessageStatus)
  status!: MessageStatus;
}
