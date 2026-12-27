import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { WebAuthnModule } from './auth/webauthn/webauthn.module';
import { UsersModule } from './users/users.module';
import { CoursesModule } from './courses/courses.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { CertificatesModule } from './certificates/certificates.module';
import { DonationsModule } from './donations/donations.module';
import { ContactModule } from './contact/contact.module';
import { VolunteersModule } from './volunteers/volunteers.module';
import { NewsletterModule } from './newsletter/newsletter.module';
import { BlogModule } from './blog/blog.module';
import { SettingsModule } from './settings/settings.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { StorageModule } from './storage/storage.module';
import { SearchModule } from './search/search.module';
import { LmsModule } from './lms/lms.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { GqlThrottlerGuard } from './common/guards/gql-throttler.guard';
import { GraphqlModule } from './graphql/graphql.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { EventsModule } from './events/events.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Fails fast on boot if a required variable is missing, rather than
      // surfacing a confusing error deep in a request later.
      validate: (env) => {
        const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
        const missing = required.filter((key) => !env[key]);
        if (missing.length) {
          throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
        }
        return env;
      },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100, // sane global default; sensitive routes set tighter @Throttle() overrides
      },
    ]),
    ScheduleModule.forRoot(), // powers the blog sync cron and the weekly newsletter digest cron
    PrismaModule,
    AuditModule,
    AuthModule,
    WebAuthnModule,
    UsersModule,
    CoursesModule,
    EnrollmentsModule,
    CertificatesModule,
    DonationsModule,
    ContactModule,
    VolunteersModule,
    NewsletterModule,
    BlogModule,
    SettingsModule,
    AnalyticsModule,
    StorageModule,
    SearchModule,
    LmsModule,
    GraphqlModule,
    CampaignsModule,
    EventsModule,
  ],
  providers: [
    // Order matters: global rate limiting, then auth, then RBAC.
    { provide: APP_GUARD, useClass: GqlThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
