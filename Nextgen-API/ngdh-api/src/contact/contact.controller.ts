import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ContactService } from './contact.service';
import { CreateContactMessageDto, UpdateContactStatusDto } from './dto/contact.dto';

@Controller('contact')
export class ContactController {
  constructor(private contactService: ContactService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  create(@Body() dto: CreateContactMessageDto, @Req() req: Request) {
    return this.contactService.create(dto, req.ip);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get()
  list(@Query('status') status?: string) {
    return this.contactService.list(status);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateContactStatusDto, @CurrentUser() user: AuthenticatedUser) {
    return this.contactService.updateStatus(id, dto, user.userId);
  }
}
