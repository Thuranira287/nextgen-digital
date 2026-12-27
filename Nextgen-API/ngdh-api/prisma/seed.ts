/**
 * Seeds a super admin account and one sample published course.
 * Run with: npm run prisma:seed  (after `npx prisma migrate dev`)
 *
 * Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env before running.
 * Existing accounts with that email are promoted and their password is
 * synchronized with SEED_ADMIN_PASSWORD.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail) throw new Error('Set SEED_ADMIN_EMAIL in .env before seeding');
  if (!adminPassword || adminPassword.length < 10) {
    throw new Error('Set SEED_ADMIN_PASSWORD in .env to a value of at least 10 characters before seeding');
  }

  const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash, role: 'SUPER_ADMIN', emailVerifiedAt: new Date() },
    create: {
      email: adminEmail,
      fullName: 'Super Admin',
      passwordHash,
      role: 'SUPER_ADMIN',
      emailVerifiedAt: new Date(),
    },
  });
  console.log(`Seeded super admin: ${admin.email}`);

  const course = await prisma.course.upsert({
    where: { slug: 'digital-literacy' },
    update: {},
    create: {
      slug: 'digital-literacy',
      title: 'Digital Literacy Foundations',
      description: 'An 8-week beginner course covering devices, the internet, productivity tools, and online safety.',
      level: 'BEGINNER',
      durationWeeks: 8,
      isPublished: true,
      priceCents: 0,
    },
  });
  console.log(`Seeded course: ${course.title}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
