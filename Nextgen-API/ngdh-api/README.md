# NextGen Digital Hub — API

The core backend for NextGen Digital Hub: authentication and identity, a
learning management system, digitally-signed certificates, donations and
payments, and content management for the blog and newsletter.

Built with NestJS, Prisma, and PostgreSQL.

## Features

**Identity & access**
Email/password authentication with argon2id hashing, Google and Microsoft
OAuth, WebAuthn/passkey registration and passwordless sign-in, TOTP-based
two-factor authentication with encrypted-at-rest secrets and single-use
recovery codes, JWT access tokens with rotating, reuse-detecting refresh
tokens, and nine-role RBAC (Super Admin, Administrator, Finance, Trainer,
Volunteer, Student, Parent, Corporate Partner, Guest).

**Learning management**
Courses, cohorts, enrollments, and progress tracking, with full lesson
content, assignments with grading, quizzes with server-side scoring (the
answer key is never sent to the client before an attempt is submitted), and
per-session attendance tracking with cohort-level attendance rates.
Completing a course automatically creates a certificate — which only
becomes valid once an authorized official reviews and digitally signs it
with an Ed25519 signature, independently verifiable by anyone via a public
endpoint.

**Donations & payments**
A provider-agnostic architecture supporting M-Pesa, Airtel Money, Stripe
(one-time and recurring), and PayPal, with signature-verified webhooks,
idempotent charge creation, and refund handling.

**Content**
A blog engine that unifies posts written directly in the admin console with
posts synced from an external blog, plus a scheduled newsletter digest
covering both.

**Email campaigns**
Admins compose a campaign, preview it, send a test copy, and send it to newsletter
subscribers, the learners of a course, or holders of a role. Sending is guarded
so a campaign can never go out twice, and bodies are sanitized.

**Operations**
An immutable audit log, an admin analytics dashboard, site-wide settings,
and self-service data export and account deletion.

## Tech stack

- **Runtime**: Node.js, NestJS
- **Database**: PostgreSQL via Prisma
- **Auth**: Passport (JWT, Google OAuth2, Microsoft), argon2, otplib
- **Payments**: Stripe, PayPal REST, M-Pesa Daraja, Airtel Money Collections
- **Email**: Nodemailer (any SMTP provider)
- **File storage**: Cloudinary (profile photos, blog cover images)
- **Search**: PostgreSQL full-text search across courses and blog posts
- **GraphQL**: read-only, public `/graphql` endpoint (Apollo Server 4, code-first schema) over published courses, blog posts, and search
- **Scheduling**: `@nestjs/schedule` (blog sync, newsletter digests)

## API surface

All routes are prefixed `/v1`.

| Area | Routes |
|---|---|
| Auth | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/mfa/*`, `/auth/google`, `/auth/microsoft`, `/auth/webauthn/*` |
| Users | `/users/me`, `/users/me/export`, `/users/me` (DELETE), `/users`, `/users/:id/role`, `/users/:id/deactivate` |
| Courses | `/courses`, `/courses/:slug`, `/courses/admin/all` |
| Enrollments | `/enrollments`, `/enrollments/me`, `/enrollments/:id/progress` |
| Lessons | `/courses/:id/lessons`, `/lessons/:id`, `/courses/:id/lessons/admin` |
| Assignments | `/lessons/:id/assignments`, `/assignments/:id/submit`, `/assignments/:id/submissions`, `/submissions/:id/grade` |
| Quizzes | `/lessons/:id/quizzes`, `/quizzes/:id/take`, `/quizzes/:id/attempts`, `/quizzes/:id/my-attempts` |
| Attendance | `/attendance/sessions`, `/cohorts/:id/attendance/sessions`, `/attendance/sessions/:id/record`, `/cohorts/:id/attendance/me`, `/cohorts/:id/attendance/summary` |
| Certificates | `/certificates/me`, `/certificates/pending`, `/certificates/:id/approve`, `/certificates/verify/:code`, `/certificates/signing-key`, `/certificates/:id/revoke` |
| Donations | `/donations`, `/donations/me`, `/donations/:id/reconcile`, `/donations/:id/refund`, `/donations/webhooks/:provider` |
| Blog | `/blog`, `/blog/:slug`, `/blog/admin/all`, `/blog/sync` |
| Campaigns | `/campaigns`, `/campaigns/:id/preview`, `/campaigns/:id/test`, `/campaigns/:id/send` |
| Newsletter | `/newsletter/subscribe`, `/newsletter/unsubscribe`, `/newsletter/digest/preview`, `/newsletter/digest/send` |
| Contact / Volunteers | `/contact`, `/volunteers` |
| Analytics | `/analytics/overview`, `/analytics/donations/trend` |
| Settings | `/settings` |
| Storage | `/storage/upload` |
| Search | `/search` |
| GraphQL | `/graphql` — queries: `courses`, `courseBySlug`, `blogPosts`, `blogPostBySlug`, `search` |

## Development

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

Run tests:

```bash
npm test
```

See **[SETUP.md](./SETUP.md)** for everything you need to configure —
credentials, environment variables, and deployment steps.

## Security

- argon2id password hashing; TOTP secrets and other sensitive fields
  encrypted at rest with AES-256-GCM
- Rotating, reuse-detecting refresh tokens in httpOnly cookies; short-lived
  JWT access tokens
- Role-based access control, enforced by default (routes are private unless
  explicitly marked public)
- Rate limiting, account lockout, and audit logging on every sensitive action
- Strict input validation on every endpoint; parameterized queries throughout
- Webhook signature verification for every payment provider
- Certificates are cryptographically signed (Ed25519), not just
  database-flagged as valid

## License

Proprietary — NextGen Digital Hub / Almark Tech Solutions Ltd.
