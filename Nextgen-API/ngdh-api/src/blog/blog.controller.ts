import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Public, CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { BlogService } from './blog.service';
import { BlogSyncService } from './blog-sync.service';
import { CreateBlogPostDto, UpdateBlogPostDto } from './dto/blog-post.dto';

@Controller('blog')
export class BlogController {
  constructor(private blogService: BlogService, private blogSyncService: BlogSyncService) {}

  @Public()
  @Get()
  listPublished(@Query('category') category?: string) {
    return this.blogService.listPublished(category);
  }

  @Public()
  @Get(':slug')
  getBySlug(@Param('slug') slug: string) {
    return this.blogService.getBySlug(slug);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Get('admin/all')
  listAll() {
    return this.blogService.listAll();
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Post()
  create(@Body() dto: CreateBlogPostDto, @CurrentUser() user: AuthenticatedUser) {
    return this.blogService.create(dto, user.userId);
  }

  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBlogPostDto, @CurrentUser() user: AuthenticatedUser) {
    return this.blogService.update(id, dto, user.userId);
  }

  // Manual trigger alongside the automatic 6-hourly sync — useful right
  // after publishing something on the source blog, or to verify the
  // scraper is still working against the live site.
  @Roles(Role.ADMINISTRATOR, Role.SUPER_ADMIN)
  @Post('sync')
  triggerSync() {
    return this.blogSyncService.sync();
  }
}
