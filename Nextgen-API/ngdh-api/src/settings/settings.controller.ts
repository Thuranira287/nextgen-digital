import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { SettingsService } from './settings.service';
import { UpdateSettingDto } from './dto/setting.dto';

@Controller('settings')
export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  // Public: the frontend needs to know maintenanceMode/registrationsOpen/
  // donationsEnabled before rendering, without requiring a login.
  @Public()
  @Get()
  getAll() {
    return this.settingsService.getAll();
  }

  @Roles(Role.SUPER_ADMIN)
  @Put(':key')
  set(@Param('key') key: string, @Body() dto: UpdateSettingDto, @CurrentUser() user: AuthenticatedUser) {
    return this.settingsService.set(key, dto.value, user.userId);
  }
}
