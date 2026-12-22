import { Module } from '@nestjs/common';
import { BlogController } from './blog.controller';
import { BlogService } from './blog.service';
import { BlogSyncService } from './blog-sync.service';

@Module({
  controllers: [BlogController],
  providers: [BlogService, BlogSyncService],
  exports: [BlogService],
})
export class BlogModule {}
