-- Mirrors prisma/schema.prisma exactly. This file exists only so the schema
-- can be validated against a real PostgreSQL instance in this sandbox, where
-- `npx prisma migrate dev` cannot run (no access to binaries.prisma.sh).
-- In any normal environment, ignore this file and use:
--   npx prisma migrate dev --name init
-- which generates and applies the equivalent migration automatically.

CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN','ADMINISTRATOR','FINANCE','TRAINER','VOLUNTEER','STUDENT','PARENT','CORPORATE_PARTNER','GUEST');
CREATE TYPE "CourseLevel" AS ENUM ('BEGINNER','INTERMEDIATE','ADVANCED');
CREATE TYPE "EnrollmentStatus" AS ENUM ('PENDING','ACTIVE','COMPLETED','WITHDRAWN');
CREATE TYPE "DonationFrequency" AS ENUM ('ONE_TIME','MONTHLY');
CREATE TYPE "PaymentProvider" AS ENUM ('MPESA','AIRTEL_MONEY','STRIPE','PAYPAL','MANUAL');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING','SUCCEEDED','FAILED','REFUNDED');

CREATE TABLE "users" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" TEXT UNIQUE NOT NULL,
  "emailVerifiedAt" TIMESTAMP,
  "fullName" TEXT NOT NULL,
  "phone" TEXT,
  "passwordHash" TEXT,
  "role" "Role" NOT NULL DEFAULT 'STUDENT',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP,
  "guardianId" UUID REFERENCES "users"("id"),
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX "users_role_idx" ON "users"("role");

CREATE TABLE "refresh_tokens" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tokenHash" TEXT UNIQUE NOT NULL,
  "family" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "expiresAt" TIMESTAMP NOT NULL,
  "revokedAt" TIMESTAMP,
  "replacedBy" TEXT,
  "ip" TEXT,
  "userAgent" TEXT
);
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");
CREATE INDEX "refresh_tokens_family_idx" ON "refresh_tokens"("family");

CREATE TABLE "audit_logs" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "action" TEXT NOT NULL,
  "entityType" TEXT,
  "entityId" TEXT,
  "metadata" JSONB,
  "ip" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX "audit_logs_userId_idx" ON "audit_logs"("userId");
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

CREATE TABLE "courses" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" TEXT UNIQUE NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "level" "CourseLevel" NOT NULL DEFAULT 'BEGINNER',
  "durationWeeks" INTEGER NOT NULL,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "priceCents" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE "_CourseTrainers" (
  "A" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "B" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  UNIQUE ("A","B")
);

CREATE TABLE "cohorts" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "courseId" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "label" TEXT NOT NULL,
  "startDate" TIMESTAMP NOT NULL,
  "endDate" TIMESTAMP NOT NULL,
  "capacity" INTEGER NOT NULL DEFAULT 30,
  "location" TEXT
);

CREATE TABLE "enrollments" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "courseId" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
  "cohortId" UUID REFERENCES "cohorts"("id") ON DELETE SET NULL,
  "status" "EnrollmentStatus" NOT NULL DEFAULT 'PENDING',
  "progressPct" INTEGER NOT NULL DEFAULT 0,
  "enrolledAt" TIMESTAMP NOT NULL DEFAULT now(),
  "completedAt" TIMESTAMP,
  UNIQUE ("userId","courseId","cohortId")
);

CREATE TABLE "certificates" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "verificationCode" TEXT UNIQUE NOT NULL,
  "userId" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "enrollmentId" UUID UNIQUE NOT NULL REFERENCES "enrollments"("id") ON DELETE CASCADE,
  "issuedAt" TIMESTAMP NOT NULL DEFAULT now(),
  "revokedAt" TIMESTAMP,
  "revokedReason" TEXT
);
CREATE INDEX "certificates_userId_idx" ON "certificates"("userId");

CREATE TABLE "donations" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "donorId" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "donorEmail" TEXT NOT NULL,
  "donorName" TEXT,
  "isAnonymousPublic" BOOLEAN NOT NULL DEFAULT false,
  "amountCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'KES',
  "frequency" "DonationFrequency" NOT NULL DEFAULT 'ONE_TIME',
  "provider" "PaymentProvider" NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "providerRef" TEXT,
  "receiptNumber" TEXT UNIQUE,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX "donations_status_idx" ON "donations"("status");
CREATE INDEX "donations_donorEmail_idx" ON "donations"("donorEmail");

CREATE TABLE "payment_transactions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "donationId" UUID NOT NULL REFERENCES "donations"("id") ON DELETE CASCADE,
  "provider" "PaymentProvider" NOT NULL,
  "status" "PaymentStatus" NOT NULL,
  "rawPayload" JSONB NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE "webhook_events" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "provider" "PaymentProvider" NOT NULL,
  "externalId" TEXT NOT NULL,
  "receivedAt" TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE ("provider","externalId")
);

CREATE TYPE "ContactSubject" AS ENUM ('ENROLLING','VOLUNTEERING','PARTNERSHIP','DONATING','MEDIA','OTHER');
CREATE TYPE "MessageStatus" AS ENUM ('NEW','IN_PROGRESS','RESOLVED');
CREATE TYPE "VolunteerRole" AS ENUM ('TRAINER','MENTOR','SPECIALIST','UNSURE');
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW','REVIEWING','ACCEPTED','DECLINED');

CREATE TABLE "contact_messages" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "subject" "ContactSubject" NOT NULL,
  "message" TEXT NOT NULL,
  "status" "MessageStatus" NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX "contact_messages_status_idx" ON "contact_messages"("status");

CREATE TABLE "volunteer_applications" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "fullName" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "role" "VolunteerRole" NOT NULL,
  "skills" TEXT NOT NULL,
  "availability" TEXT,
  "status" "ApplicationStatus" NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX "volunteer_applications_status_idx" ON "volunteer_applications"("status");

CREATE TABLE "newsletter_subscribers" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" TEXT UNIQUE NOT NULL,
  "subscribedAt" TIMESTAMP NOT NULL DEFAULT now(),
  "unsubscribedAt" TIMESTAMP
);
