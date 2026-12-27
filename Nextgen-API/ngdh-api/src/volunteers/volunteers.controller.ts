import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { VolunteersService } from './volunteers.service';
import { CreateVolunteerApplicationDto, UpdateApplicationStatusDto } from './dto/volunteer.dto';

@Controller('volunteers')
export class VolunteersController {
  constructor(private volunteersService: VolunteersService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  create(@Body() dto: CreateVolunteerApplicationDto, @Req() req: Request) {
    return this.volunteersService.create(dto, req.ip);
  }

  @Roles(Role.VOLUNTEER)
  @Get('me')
  myApplication(@CurrentUser() user: AuthenticatedUser) {
    return this.volunteersService.findMyApplication(user.email);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get()
  list(@Query('status') status?: string) {
    return this.volunteersService.list(status);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateApplicationStatusDto, @CurrentUser() user: AuthenticatedUser) {
    return this.volunteersService.updateStatus(id, dto, user.userId);
  }
}
