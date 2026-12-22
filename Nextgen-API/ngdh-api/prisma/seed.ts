/**
 * Seeds a super admin account and one sample published course.
 * Run with: npm run prisma:seed  (after `npx prisma migrate dev`)
 *
 * SECURITY: the seeded admin password below is a placeholder — change it
 * immediately after first login, or better, set SEED_ADMIN_PASSWORD in
 * your environment before running this script.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@nextgendigitalhub.org';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMeImmediately123!';

  const passwordHash = await argon2.hash(adminPassword, { type: argon2.argon2id });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      fullName: 'Super Admin',
      passwordHash,
      role: 'SUPER_ADMIN',
      emailVerifiedAt: new Date(),
    },
  });
  console.log(`Seeded super admin: ${admin.email} (change the password immediately)`);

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
