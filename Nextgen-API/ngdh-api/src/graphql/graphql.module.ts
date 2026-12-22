import { Module } from '@nestjs/common';
import { GraphQLModule as NestGraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { join } from 'path';
import { CoursesModule } from '../courses/courses.module';
import { BlogModule } from '../blog/blog.module';
import { SearchModule } from '../search/search.module';
import { CoursesResolver, BlogResolver, SearchResolver } from './resolvers';

@Module({
  imports: [
    NestGraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      // Generate the SDL in memory in production. The runtime container only
      // ships compiled files and runs as a non-root user, so it must not need
      // a writable source tree at startup. Keep the checked-in SDL refreshed
      // during local development.
      autoSchemaFile:
        process.env.NODE_ENV === 'production'
          ? true
          : join(process.cwd(), 'src/graphql/schema.gql'),
      sortSchema: true,
      playground: process.env.NODE_ENV !== 'production',
      // Both req and res must be in the context: GqlThrottlerGuard reads both.
      context: ({ req, res }: any) => ({ req, res }),
    }),
    CoursesModule,
    BlogModule,
    SearchModule,
  ],
  providers: [CoursesResolver, BlogResolver, SearchResolver],
})
export class GraphqlModule {}
