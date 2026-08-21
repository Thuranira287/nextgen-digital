import { Controller, Get } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN, Role.FINANCE)
  @Get('overview')
  overview() {
    return this.analyticsService.overview();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN, Role.FINANCE)
  @Get('donations/trend')
  donationTrend() {
    return this.analyticsService.donationTrend();
  }
}
