import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as cheerio from 'cheerio';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

interface ScrapedPost {
  title: string;
  url: string;
  excerpt: string;
  coverImageUrl?: string;
  category?: string;
}

/**
 * Pulls the latest posts from the author's existing blog and adds them to
 * the unified feed as source=EXTERNAL — title, excerpt, and a link back to
 * the original. It deliberately does NOT copy full article bodies: the
 * originating site is the canonical home for that content, and reproducing
 * it wholesale elsewhere would be both a copyright problem and pointless
 * duplication. Readers click through to read the full piece.
 *
 * HONEST LIMITATION: this was written and syntax/type-checked in a sandbox
 * whose network allowlist doesn't include aitechblogs.netlify.app, so the
 * scraping selectors below could not be tested against the site's actual
 * live HTML — only against the markdown-rendered content a fetch tool
 * returned during development, which showed a consistent card pattern
 * (image → category link → "## [Title](/post/slug)" → excerpt paragraph →
 * author/date line) but not the underlying markup. The parser below uses
 * generic, resilient selectors (any link to `/post/`) rather than
 * guessing specific class names, which should hold up — but confirm this
 * runs cleanly against production before relying on it, and check the logs
 * after the first scheduled run.
 */
@Injectable()
export class BlogSyncService {
  private readonly logger = new Logger(BlogSyncService.name);

  constructor(private prisma: PrismaService, private audit: AuditService, private config: ConfigService) {}

  private get sourceUrl(): string {
    return this.config.get<string>('AITECHBLOGS_SOURCE_URL') ?? 'https://aitechblogs.netlify.app';
  }

  private get sourceName(): string {
    return this.config.get<string>('AITECHBLOGS_SOURCE_NAME') ?? 'TechBlog AI';
  }

  // Runs every 6 hours. Also callable on demand via POST /blog/sync (admin).
  @Cron(CronExpression.EVERY_6_HOURS)
  async scheduledSync() {
    try {
      const result = await this.sync();
      this.logger.log(`Blog sync complete: ${result.created} new, ${result.updated} updated, ${result.skipped} unchanged`);
    } catch (err) {
      this.logger.error('Scheduled blog sync failed', err as Error);
    }
  }

  async sync(): Promise<{ created: number; updated: number; skipped: number }> {
    const html = await this.fetchHtml(this.sourceUrl);
    const posts = this.parsePosts(html);

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const post of posts) {
      const slug = this.slugFromUrl(post.url);
      const existing = await this.prisma.blogPost.findUnique({ where: { slug } });

      if (!existing) {
        await this.prisma.blogPost.create({
          data: {
            slug,
            title: post.title,
            excerpt: post.excerpt,
            coverImageUrl: post.coverImageUrl,
            category: post.category,
            source: 'EXTERNAL',
            externalUrl: post.url,
            externalSourceName: this.sourceName,
            authorName: this.sourceName,
            isPublished: true,
            publishedAt: new Date(),
          },
        });
        created++;
      } else if (existing.source === 'EXTERNAL' && (existing.title !== post.title || existing.excerpt !== post.excerpt)) {
        await this.prisma.blogPost.update({
          where: { id: existing.id },
          data: { title: post.title, excerpt: post.excerpt, coverImageUrl: post.coverImageUrl ?? existing.coverImageUrl },
        });
        updated++;
      } else {
        skipped++;
      }
    }

    await this.audit.record({ action: 'blog.sync.completed', metadata: { created, updated, skipped, source: this.sourceUrl } });
    return { created, updated, skipped };
  }

  private async fetchHtml(url: string): Promise<string> {
    const res = await fetch(url, { headers: { 'User-Agent': 'NextGenDigitalHub-BlogSync/1.0' } });
    if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
    return res.text();
  }

  private parsePosts(html: string): ScrapedPost[] {
    const $ = cheerio.load(html);
    const posts: ScrapedPost[] = [];
    const seen = new Set<string>();

    // Generic strategy: every link to a /post/<slug> page is a candidate.
    // Walk up to the nearest reasonably-sized ancestor block to scope the
    // search for a title, image, excerpt, and category near that link,
    // rather than assuming a specific card class name.
    $('a[href*="/post/"]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;
      const url = href.startsWith('http') ? href : new URL(href, this.sourceUrl).toString();
      if (seen.has(url)) return;

      // A post link's own text is often the title (when it wraps a heading).
      let title = $(el).text().trim();
      const container = $(el).closest('article, .card, div').length ? $(el).closest('article, .card, div') : $(el).parent();

      if (!title || title.length < 4) {
        title = container.find('h1, h2, h3').first().text().trim();
      }
      if (!title || title.length < 4) return; // can't use this link without a title

      const excerpt = container.find('p').first().text().trim().slice(0, 400);
      const img = container.find('img').first().attr('src');
      const category = container.find('a[href*="/category/"]').first().text().trim();

      seen.add(url);
      posts.push({
        title,
        url,
        excerpt: excerpt || title,
        coverImageUrl: img,
        category: category || undefined,
      });
    });

    return posts;
  }

  private slugFromUrl(url: string): string {
    const path = new URL(url).pathname.replace(/\/$/, '');
    const last = path.split('/').pop() || path;
    return `external-${last}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  }
}
