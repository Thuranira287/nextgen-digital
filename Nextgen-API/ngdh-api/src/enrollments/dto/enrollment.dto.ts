import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CreateEnrollmentDto {
  @IsUUID()
  courseId!: string;

  @IsOptional()
  @IsUUID()
  cohortId?: string;
}

export class UpdateProgressDto {
  @IsInt()
  @Min(0)
  @Max(100)
  progressPct!: number;
}
