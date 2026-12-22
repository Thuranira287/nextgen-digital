import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto, SendTestDto, UpdateCampaignDto } from './dto/campaign.dto';

@Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
@Controller('campaigns')
export class CampaignsController {
  constructor(private campaigns: CampaignsService) {}

  @Get() list() { return this.campaigns.list(); }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.get(id); }
  @Get(':id/preview') preview(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.preview(id); }

  @Post() create(@Body() dto: CreateCampaignDto, @CurrentUser() u: AuthenticatedUser) { return this.campaigns.create(dto, u.userId); }

  @Patch(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCampaignDto, @CurrentUser() u: AuthenticatedUser) {
    return this.campaigns.update(id, dto, u.userId);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post(':id/test')
  sendTest(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SendTestDto, @CurrentUser() u: AuthenticatedUser) {
    return this.campaigns.sendTest(id, dto.email, u.userId);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post(':id/send')
  send(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    return this.campaigns.send(id, u.userId);
  }
}
