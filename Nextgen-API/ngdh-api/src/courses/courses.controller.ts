import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CoursesService } from './courses.service';
import { CreateCourseDto, SetCourseTrainersDto, UpdateCourseDto } from './dto/course.dto';

@Controller('courses')
export class CoursesController {
  constructor(private coursesService: CoursesService) {}

  @Public()
  @Get()
  listPublished() {
    return this.coursesService.listPublished();
  }

  @Roles(Role.TRAINER)
  @Get('trainer/mine')
  listAssigned(@CurrentUser() user: AuthenticatedUser) {
    return this.coursesService.listAssigned(user.userId);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get('admin/trainers')
  listTrainers() {
    return this.coursesService.listTrainers();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/trainers')
  setTrainers(
    @Param('id') id: string,
    @Body() dto: SetCourseTrainersDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.setTrainers(id, dto.trainerIds, user.userId);
  }

  @Public()
  @Get(':slug')
  getBySlug(@Param('slug') slug: string) {
    return this.coursesService.getBySlug(slug);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get('admin/all')
  listAll() {
    return this.coursesService.listAll();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateCourseDto, @CurrentUser() user: AuthenticatedUser) {
    return this.coursesService.create(dto, user.userId);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCourseDto, @CurrentUser() user: AuthenticatedUser) {
    return this.coursesService.update(id, dto, user.userId);
  }
}
