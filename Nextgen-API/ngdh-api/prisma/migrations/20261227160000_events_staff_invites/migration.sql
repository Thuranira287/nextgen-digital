CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "location" TEXT,
    "imageUrl" TEXT,
    "registrationUrl" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "events_isPublished_startsAt_idx" ON "events"("isPublished", "startsAt");

CREATE TABLE "staff_invitation_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_invitation_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "staff_invitation_tokens_tokenHash_key" ON "staff_invitation_tokens"("tokenHash");
CREATE INDEX "staff_invitation_tokens_userId_idx" ON "staff_invitation_tokens"("userId");
CREATE INDEX "staff_invitation_tokens_expiresAt_idx" ON "staff_invitation_tokens"("expiresAt");

ALTER TABLE "staff_invitation_tokens"
ADD CONSTRAINT "staff_invitation_tokens_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
