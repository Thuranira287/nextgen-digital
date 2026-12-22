import { Args, Query, Resolver } from '@nestjs/graphql';
import { CoursesService } from '../courses/courses.service';
import { BlogService } from '../blog/blog.service';
import { SearchService } from '../search/search.service';
import { CourseType, BlogPostType, SearchResultType } from './types';

/**
 * Read-only, public GraphQL layer over the same published courses and blog
 * posts the REST API already serves. It calls straight into the existing
 * services, so business rules live in exactly one place.
 *
 * There are intentionally no mutations and no authenticated queries: the
 * whole /graphql endpoint is exempted from the global JWT guard (see
 * JwtAuthGuard) because everything reachable through it is public data.
 * Adding an authenticated field later means revisiting that exemption with
 * a real per-field check.
 */
@Resolver(() => CourseType)
export class CoursesResolver {
  constructor(private coursesService: CoursesService) {}

  @Query(() => [CourseType])
  courses() {
    return this.coursesService.listPublished();
  }

  @Query(() => CourseType, { nullable: true })
  courseBySlug(@Args('slug') slug: string) {
    return this.coursesService.getBySlug(slug).catch(() => null);
  }
}

@Resolver(() => BlogPostType)
export class BlogResolver {
  constructor(private blogService: BlogService) {}

  @Query(() => [BlogPostType])
  blogPosts(@Args('category', { nullable: true }) category?: string) {
    return this.blogService.listPublished(category);
  }

  @Query(() => BlogPostType, { nullable: true })
  blogPostBySlug(@Args('slug') slug: string) {
    return this.blogService.getBySlug(slug).catch(() => null);
  }
}

@Resolver(() => SearchResultType)
export class SearchResolver {
  constructor(private searchService: SearchService) {}

  @Query(() => [SearchResultType])
  search(@Args('query') query: string) {
    return this.searchService.search(query);
  }
}
