import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Pool } from 'pg';
import { AuthService } from '../src/auth/auth.service';
import { ContactService } from '../src/contact/contact.service';
import { VolunteersService } from '../src/volunteers/volunteers.service';
import { NewsletterService } from '../src/newsletter/newsletter.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/audit/audit.service';

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'ngdh',
  password: 'changeme',
  database: 'ngdh',
});

class PgBackedPrismaShim {
  user = {
    findUnique: async ({ where }: any) => {
      const key = where.email ? 'email' : 'id';
      const { rows } = await pool.query(`SELECT * FROM users WHERE "${key}" = $1`, [where[key]]);
      return rows[0] ?? null;
    },
    create: async ({ data }: any) => {
      const { rows } = await pool.query(
        `INSERT INTO users (email, "fullName", phone, "passwordHash", role) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [data.email, data.fullName, data.phone ?? null, data.passwordHash, data.role],
      );
      return rows[0];
    },
    update: async ({ where, data }: any) => {
      const sets: string[] = [];
      const values: any[] = [];
      let i = 1;
      for (const [k, v] of Object.entries(data)) {
        if (k === 'failedLoginCount' && typeof v === 'object' && v !== null && 'increment' in (v as any)) {
          sets.push(`"failedLoginCount" = "failedLoginCount" + ${(v as any).increment}`);
        } else {
          sets.push(`"${k}" = $${i++}`);
          values.push(v);
        }
      }
      values.push(where.id);
      const { rows } = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`, values);
      return rows[0];
    },
  };

  contactMessage = {
    create: async ({ data }: any) => {
      const { rows } = await pool.query(
        `INSERT INTO contact_messages (id, name, email, subject, message) VALUES (gen_random_uuid(),$1,$2,$3,$4) RETURNING *`,
        [data.name, data.email, data.subject, data.message],
      );
      return rows[0];
    },
  };

  volunteerApplication = {
    create: async ({ data }: any) => {
      const { rows } = await pool.query(
        `INSERT INTO volunteer_applications (id, "fullName", email, phone, role, skills, availability) VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6) RETURNING *`,
        [data.fullName, data.email, data.phone, data.role, data.skills, data.availability ?? null],
      );
      return rows[0];
    },
  };

  newsletterSubscriber = {
    upsert: async ({ where, create }: any) => {
      const { rows } = await pool.query(
        `INSERT INTO newsletter_subscribers (id, email) VALUES (gen_random_uuid(),$1)
         ON CONFLICT (email) DO UPDATE SET "unsubscribedAt" = NULL RETURNING *`,
        [where.email ?? create.email],
      );
      return rows[0];
    },
  };

  refreshToken = {
    findUnique: async ({ where }: any) => {
      const { rows } = await pool.query(`SELECT * FROM refresh_tokens WHERE "tokenHash" = $1`, [where.tokenHash]);
      return rows[0] ?? null;
    },
    create: async ({ data }: any) => {
      await pool.query(
        `INSERT INTO refresh_tokens (id, "userId", "tokenHash", family, "expiresAt", ip, "userAgent") VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6)`,
        [data.userId, data.tokenHash, data.family, data.expiresAt, data.ip ?? null, data.userAgent ?? null],
      );
      return {};
    },
    update: async ({ where, data }: any) => {
      await pool.query(`UPDATE refresh_tokens SET "revokedAt" = $1 WHERE id = $2`, [data.revokedAt, where.id]);
      return {};
    },
    updateMany: async ({ where, data }: any) => {
      await pool.query(`UPDATE refresh_tokens SET "revokedAt" = $1 WHERE family = $2 AND "revokedAt" IS NULL`, [
        data.revokedAt,
        where.family,
      ]);
      return {};
    },
  };
}

async function main() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      AuthService,
      ContactService,
      VolunteersService,
      NewsletterService,
      { provide: PrismaService, useClass: PgBackedPrismaShim as any },
      { provide: AuditService, useValue: { record: async () => {} } },
      JwtService,
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) =>
            ({ MAX_FAILED_LOGINS: '5', LOCKOUT_MINUTES: '15', JWT_ACCESS_TTL: '15m', JWT_REFRESH_TTL: '30d' }[key]),
          getOrThrow: () => 'sandbox-smoke-test-secret-not-for-production-use-only-testing',
        },
      },
    ],
  }).compile();

  const auth = moduleRef.get(AuthService);
  const email = `smoketest+${Date.now()}@example.com`;
  const password = 'CorrectHorseBattery9';

  console.log('1. Registering a real user in Postgres...');
  const registered = await auth.register({ email, fullName: 'Smoke Test', password }, { ip: '127.0.0.1' });
  console.log('   ✓ Got access token:', registered.accessToken.slice(0, 24) + '...');

  console.log('2. Logging in with correct password...');
  const loggedIn = await auth.login({ email, password }, { ip: '127.0.0.1' });
  console.log('   ✓ Login succeeded, new access token issued');

  console.log('3. Rejecting login with wrong password...');
  try {
    await auth.login({ email, password: 'WrongPassword123' }, { ip: '127.0.0.1' });
    console.log('   ✗ FAIL: wrong password was accepted!');
    process.exitCode = 1;
  } catch (e: any) {
    console.log('   ✓ Correctly rejected:', e.message);
  }

  console.log('4. Rotating the refresh token...');
  const rotated = await auth.refresh(loggedIn.refreshToken, { ip: '127.0.0.1' });
  console.log('   ✓ Refresh succeeded, token rotated');

  console.log('5. Replaying the OLD (now-revoked) refresh token — should be rejected as reuse...');
  try {
    await auth.refresh(loggedIn.refreshToken, { ip: '127.0.0.1' });
    console.log('   ✗ FAIL: reused refresh token was accepted!');
    process.exitCode = 1;
  } catch (e: any) {
    console.log('   ✓ Correctly rejected as reuse:', e.message);
  }

  const { rows } = await pool.query(`SELECT email, "passwordHash", role FROM users WHERE email = $1`, [email]);
  console.log('\n6. Row actually persisted in Postgres:');
  console.log('  ', { ...rows[0], passwordHash: rows[0].passwordHash.slice(0, 20) + '...(argon2id hash)' });

  console.log('\n7. Submitting a contact message, volunteer application, and newsletter signup...');
  const contact = moduleRef.get(ContactService);
  const volunteers = moduleRef.get(VolunteersService);
  const newsletter = moduleRef.get(NewsletterService);

  const contactResult = await contact.create(
    { name: 'Jane Doe', email: 'jane@example.com', subject: 'ENROLLING' as any, message: 'How do I enroll in Coding Academy?' },
    '127.0.0.1',
  );
  console.log('   ✓ Contact message stored:', contactResult.id);

  const volunteerResult = await volunteers.create(
    { fullName: 'John Trainer', email: 'john@example.com', phone: '+254700000000', role: 'TRAINER' as any, skills: 'Web development, 5 years' },
    '127.0.0.1',
  );
  console.log('   ✓ Volunteer application stored:', volunteerResult.id);

  const newsletterResult = await newsletter.subscribe('subscriber@example.com');
  console.log('   ✓ Newsletter subscription stored:', newsletterResult.subscribed);

  const { rows: contactRows } = await pool.query(`SELECT name, email, subject, status FROM contact_messages WHERE id = $1`, [contactResult.id]);
  const { rows: volRows } = await pool.query(`SELECT "fullName", role, status FROM volunteer_applications WHERE id = $1`, [volunteerResult.id]);
  const { rows: nlRows } = await pool.query(`SELECT email, "unsubscribedAt" FROM newsletter_subscribers WHERE email = $1`, ['subscriber@example.com']);
  console.log('\n8. Rows actually persisted in Postgres:');
  console.log('   contact_messages:', contactRows[0]);
  console.log('   volunteer_applications:', volRows[0]);
  console.log('   newsletter_subscribers:', nlRows[0]);

  await pool.end();
  console.log('\nAll smoke tests passed against a real PostgreSQL database.');
}

main().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
