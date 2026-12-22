import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AttendanceStatus, SubmissionStatus } from '@prisma/client';

export class CreateLessonDto {
  @IsUUID()
  courseId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(10)
  contentHtml!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

export class UpdateLessonDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MinLength(10) contentHtml?: string;
  @IsOptional() @IsInt() @Min(0) order?: number;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class CreateAssignmentDto {
  @IsUUID()
  lessonId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(5)
  instructions!: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxScore?: number;
}

export class SubmitAssignmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  contentText?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  fileUrl?: string;
}

export class GradeSubmissionDto {
  @IsInt()
  @Min(0)
  score!: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  feedback?: string;

  @IsEnum(SubmissionStatus)
  status!: SubmissionStatus;
}

class QuizQuestionInputDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  prompt!: string;

  @IsArray()
  @ArrayMinSize(2)
  @IsString({ each: true })
  options!: string[];

  @IsInt()
  @Min(0)
  correctIndex!: number;
}

export class CreateQuizDto {
  @IsUUID()
  lessonId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  passScorePct?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionInputDto)
  questions!: QuizQuestionInputDto[];
}

export class SubmitQuizAttemptDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  answers!: number[];
}

export class CreateAttendanceSessionDto {
  @IsUUID()
  cohortId!: string;

  @IsDateString()
  sessionDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;
}

class AttendanceRecordInputDto {
  @IsUUID()
  userId!: string;

  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class RecordAttendanceDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordInputDto)
  records!: AttendanceRecordInputDto[];
}
