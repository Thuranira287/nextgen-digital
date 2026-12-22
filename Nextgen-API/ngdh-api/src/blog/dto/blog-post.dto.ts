import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateBlogPostDto {
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  title!: string;

  @Matches(/^[a-z0-9-]+$/, { message: 'Slug must be lowercase letters, numbers, and hyphens only' })
  @MaxLength(200)
  slug!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(500)
  excerpt!: string;

  @IsString()
  @MinLength(20)
  contentHtml!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;
}

export class UpdateBlogPostDto {
  @IsOptional() @IsString() @MinLength(4) @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MinLength(10) @MaxLength(500) excerpt?: string;
  @IsOptional() @IsString() @MinLength(20) contentHtml?: string;
  @IsOptional() @IsString() @MaxLength(500) coverImageUrl?: string;
  @IsOptional() @IsString() @MaxLength(60) category?: string;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}
