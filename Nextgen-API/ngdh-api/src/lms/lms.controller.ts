import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { LessonsService } from './lessons.service';
import { AssignmentsService } from './assignments.service';
import { QuizzesService } from './quizzes.service';
import { AttendanceService } from './attendance.service';
import {
  CreateLessonDto,
  UpdateLessonDto,
  CreateAssignmentDto,
  SubmitAssignmentDto,
  GradeSubmissionDto,
  CreateQuizDto,
  SubmitQuizAttemptDto,
  CreateAttendanceSessionDto,
  RecordAttendanceDto,
} from './dto/lms.dto';

const STAFF = [Role.TRAINER, Role.ADMINISTRATOR, Role.SUPER_ADMIN];

@Controller()
export class LmsController {
  constructor(
    private lessons: LessonsService,
    private assignments: AssignmentsService,
    private quizzes: QuizzesService,
    private attendance: AttendanceService,
  ) {}

  @Public()
  @Get('courses/:courseId/lessons')
  listLessons(@Param('courseId') courseId: string) {
    return this.lessons.listForCourse(courseId);
  }

  @Roles(...STAFF)
  @Get('courses/:courseId/lessons/admin')
  listAllLessons(@Param('courseId') courseId: string) {
    return this.lessons.listAllForCourse(courseId);
  }

  @Get('lessons/:id')
  getLesson(@Param('id') id: string) {
    return this.lessons.getOne(id);
  }

  @Roles(...STAFF)
  @Post('lessons')
  createLesson(@Body() dto: CreateLessonDto, @CurrentUser() user: AuthenticatedUser) {
    return this.lessons.create(dto, user.userId);
  }

  @Roles(...STAFF)
  @Patch('lessons/:id')
  updateLesson(@Param('id') id: string, @Body() dto: UpdateLessonDto, @CurrentUser() user: AuthenticatedUser) {
    return this.lessons.update(id, dto, user.userId);
  }

  @Get('lessons/:lessonId/assignments')
  listAssignments(@Param('lessonId') lessonId: string) {
    return this.assignments.listForLesson(lessonId);
  }

  @Roles(...STAFF)
  @Post('assignments')
  createAssignment(@Body() dto: CreateAssignmentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignments.create(dto, user.userId);
  }

  @Get('assignments/:id/my-submission')
  mySubmission(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.assignments.mySubmission(id, user.userId);
  }

  @Post('assignments/:id/submit')
  submitAssignment(@Param('id') id: string, @Body() dto: SubmitAssignmentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignments.submit(id, user.userId, dto);
  }

  @Roles(...STAFF)
  @Get('assignments/:id/submissions')
  listSubmissions(@Param('id') id: string) {
    return this.assignments.listSubmissions(id);
  }

  @Roles(...STAFF)
  @Patch('submissions/:id/grade')
  gradeSubmission(@Param('id') id: string, @Body() dto: GradeSubmissionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignments.grade(id, dto, user.userId);
  }

  @Get('lessons/:lessonId/quizzes')
  listQuizzes(@Param('lessonId') lessonId: string) {
    return this.quizzes.listForLesson(lessonId);
  }

  @Get('quizzes/:id/take')
  takeQuiz(@Param('id') id: string) {
    return this.quizzes.getForTaking(id);
  }

  @Roles(...STAFF)
  @Post('quizzes')
  createQuiz(@Body() dto: CreateQuizDto, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzes.create(dto, user.userId);
  }

  @Post('quizzes/:id/attempts')
  submitQuizAttempt(@Param('id') id: string, @Body() dto: SubmitQuizAttemptDto, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzes.submitAttempt(id, user.userId, dto);
  }

  @Get('quizzes/:id/my-attempts')
  myQuizAttempts(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzes.myAttempts(id, user.userId);
  }

  @Roles(...STAFF)
  @Post('attendance/sessions')
  createAttendanceSession(@Body() dto: CreateAttendanceSessionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.attendance.createSession(dto, user.userId);
  }

  @Roles(...STAFF)
  @Get('cohorts/:cohortId/attendance/sessions')
  listAttendanceSessions(@Param('cohortId') cohortId: string) {
    return this.attendance.listSessionsForCohort(cohortId);
  }

  @Roles(...STAFF)
  @Patch('attendance/sessions/:id/record')
  recordAttendance(@Param('id') id: string, @Body() dto: RecordAttendanceDto, @CurrentUser() user: AuthenticatedUser) {
    return this.attendance.recordAttendance(id, dto, user.userId);
  }

  @Get('cohorts/:cohortId/attendance/me')
  myAttendance(@Param('cohortId') cohortId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.attendance.myAttendance(cohortId, user.userId);
  }

  @Roles(...STAFF)
  @Get('cohorts/:cohortId/attendance/summary')
  attendanceSummary(@Param('cohortId') cohortId: string) {
    return this.attendance.attendanceSummary(cohortId);
  }
}
