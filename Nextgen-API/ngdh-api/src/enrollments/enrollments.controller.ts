import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { EnrollmentsService } from './enrollments.service';
import { CreateEnrollmentDto, UpdateProgressDto } from './dto/enrollment.dto';

@Controller('enrollments')
export class EnrollmentsController {
  constructor(private enrollmentsService: EnrollmentsService) {}

  @Post()
  enroll(@Body() dto: CreateEnrollmentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.enroll(user.userId, dto.courseId, dto.cohortId);
  }

  @Get('me')
  myEnrollments(@CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.myEnrollments(user.userId);
  }

  @Roles(Role.TRAINER, Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/progress')
  updateProgress(
    @Param('id') id: string,
    @Body() dto: UpdateProgressDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.enrollmentsService.updateProgress(id, dto.progressPct, user.userId, user.role);
  }

  @Roles(Role.TRAINER)
  @Post(':id/certificate-request')
  requestCertificate(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.requestCertificate(id, user.userId);
  }

  @Delete(':id')
  withdraw(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.withdraw(id, user.userId);
  }
}
