import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UsersService } from './users.service';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AuthService } from '../auth/auth.service';
import { CreateStaffInvitationDto } from '../auth/dto/staff-invitation.dto';
import type { Request } from 'express';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService, private authService: AuthService) {}

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Post('staff-invitations')
  createStaffInvitation(
    @Body() dto: CreateStaffInvitationDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.authService.createStaffInvitation(dto, { userId: user.userId, role: user.role }, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.findById(user.userId);
  }

  @Get('me/export')
  exportMyData(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.exportMyData(user.userId);
  }

  @Delete('me')
  deleteMyAccount(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.deleteMyAccount(user.userId);
  }

  @Patch('me/avatar')
  updateAvatar(@Body('avatarUrl') avatarUrl: string, @CurrentUser() user: AuthenticatedUser) {
    return this.usersService.updateAvatar(user.userId, avatarUrl);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get()
  list(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.usersService.list(page ? Number(page) : 1, pageSize ? Number(pageSize) : 25);
  }

  @Roles(Role.SUPER_ADMIN)
  @Patch(':id/role')
  updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.usersService.updateRole(id, dto.role, admin.userId);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/deactivate')
  deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthenticatedUser) {
    return this.usersService.deactivate(id, admin.userId, admin.role);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Delete(':id/archive')
  archive(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthenticatedUser) {
    return this.usersService.archive(id, admin.userId, admin.role);
  }
}
