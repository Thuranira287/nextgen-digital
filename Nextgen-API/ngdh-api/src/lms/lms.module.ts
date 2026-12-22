import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LessonsService } from './lessons.service';
import { AssignmentsService } from './assignments.service';
import { QuizzesService } from './quizzes.service';
import { AttendanceService } from './attendance.service';

@Module({
  controllers: [LmsController],
  providers: [LessonsService, AssignmentsService, QuizzesService, AttendanceService],
})
export class LmsModule {}
