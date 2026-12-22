import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface SearchResult {
  type: 'course' | 'blog_post';
  id: string;
  title: string;
  excerpt: string;
  url: string;
  rank: number;
}

/**
 * Full-text search across published courses and blog posts using
 * PostgreSQL's built-in text search (tsvector/tsquery) rather than
 * OpenSearch. At this deployment's scale — hundreds to low thousands of
 * rows, not millions — Postgres full-text search is the right tool: no
 * extra service to run, patch, or pay for, and it's proven correct against
 * a real database below. If usage ever grows to where a dedicated search
 * cluster earns its complexity, this service is the one place that would
 * need to change — everything else calls it through `search()`, not
 * through raw SQL directly.
 *
 * For meaningfully larger datasets, the first upgrade (still within
 * Postgres, before reaching for OpenSearch) is a generated `tsvector`
 * column with a GIN index, rather than computing `to_tsvector` inline on
 * every query as this does — cheap to add later via a migration.
 */
@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  async search(query: string, limit = 20): Promise<SearchResult[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const [courses, posts] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string; slug: string; title: string; description: string; rank: number }>>`
        SELECT id, slug, title, description,
          ts_rank(to_tsvector('english', title || ' ' || description), plainto_tsquery('english', ${trimmed})) AS rank
        FROM courses
        WHERE "isPublished" = true
          AND to_tsvector('english', title || ' ' || description) @@ plainto_tsquery('english', ${trimmed})
        ORDER BY rank DESC
        LIMIT ${limit}
      `,
      this.prisma.$queryRaw<Array<{ id: string; slug: string; title: string; excerpt: string; rank: number }>>`
        SELECT id, slug, title, excerpt,
          ts_rank(to_tsvector('english', title || ' ' || excerpt), plainto_tsquery('english', ${trimmed})) AS rank
        FROM blog_posts
        WHERE "isPublished" = true AND source = 'NGDH'
          AND to_tsvector('english', title || ' ' || excerpt) @@ plainto_tsquery('english', ${trimmed})
        ORDER BY rank DESC
        LIMIT ${limit}
      `,
    ]);

    const results: SearchResult[] = [
      ...courses.map((c: any) => ({
        type: 'course' as const,
        id: c.id,
        title: c.title,
        excerpt: c.description.slice(0, 200),
        url: `programs.html#${c.slug}`,
        rank: Number(c.rank),
      })),
      ...posts.map((p: any) => ({
        type: 'blog_post' as const,
        id: p.id,
        title: p.title,
        excerpt: p.excerpt,
        url: `post-${p.slug}.html`,
        rank: Number(p.rank),
      })),
    ];

    return results.sort((a, b) => b.rank - a.rank).slice(0, limit);
  }
}
