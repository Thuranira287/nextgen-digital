import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  // OWASP-style password policy: length over complexity theatre, but we
  // still require a mix to defend against trivial dictionary passwords.
  @IsString()
  @MinLength(10, { message: 'Password must be at least 10 characters' })
  @MaxLength(128)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must include upper case, lower case, and a number',
  })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;
}
