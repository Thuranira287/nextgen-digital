import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateBlogPostDto, UpdateBlogPostDto } from './dto/blog-post.dto';

@Injectable()
export class BlogService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  /** Public feed: NGDH-authored posts and synced external posts, unified and sorted together. */
  async listPublished(category?: string) {
    return this.prisma.blogPost.findMany({
      where: { isPublished: true, ...(category ? { category } : {}) },
      orderBy: { publishedAt: 'desc' },
    });
  }

  async getBySlug(slug: string) {
    const post = await this.prisma.blogPost.findUnique({ where: { slug } });
    if (!post || !post.isPublished) throw new NotFoundException('Post not found');
    return post;
  }

  async listAll() {
    return this.prisma.blogPost.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(dto: CreateBlogPostDto, actingUserId: string) {
    const post = await this.prisma.blogPost.create({
      data: { ...dto, source: 'NGDH', authorName: 'NextGen Digital Hub Team' },
    });
    await this.audit.record({ userId: actingUserId, action: 'blog.post.created', entityType: 'BlogPost', entityId: post.id });
    return post;
  }

  async update(id: string, dto: UpdateBlogPostDto, actingUserId: string) {
    const data: any = { ...dto };
    if (dto.isPublished) {
      const existing = await this.prisma.blogPost.findUnique({ where: { id } });
      if (existing && !existing.publishedAt) data.publishedAt = new Date();
    }
    const post = await this.prisma.blogPost.update({ where: { id }, data });
    await this.audit.record({ userId: actingUserId, action: 'blog.post.updated', entityType: 'BlogPost', entityId: id });
    return post;
  }
}
