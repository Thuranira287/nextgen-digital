import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Public } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { NewsletterService } from './newsletter.service';
import { SubscribeDto } from './dto/newsletter.dto';

@Controller('newsletter')
export class NewsletterController {
  constructor(private newsletterService: NewsletterService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('subscribe')
  subscribe(@Body() dto: SubscribeDto) {
    return this.newsletterService.subscribe(dto.email);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('unsubscribe')
  unsubscribe(@Body() dto: SubscribeDto) {
    return this.newsletterService.unsubscribe(dto.email);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get()
  list() {
    return this.newsletterService.list();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get('digest/preview')
  previewDigest() {
    return this.newsletterService.buildDigest();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Post('digest/send')
  sendDigest() {
    return this.newsletterService.sendDigestToAllSubscribers();
  }
}
