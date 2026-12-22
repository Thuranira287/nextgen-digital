/**
 * SANDBOX-ONLY smoke test (see scripts/db-smoke-test.ts for why). Boots the
 * real, unmodified AppModule — every module and every global guard — with
 * only PrismaService swapped for a thin Postgres adapter, starts a real
 * HTTP listener, and issues real anonymous GraphQL requests over loopback.
 * Delete in any environment where `npx prisma generate` works.
 */
import 'reflect-metadata';
process.env.DATABASE_URL = 'postgresql://ngdh:changeme@localhost:5432/ngdh?schema=public';
process.env.JWT_ACCESS_SECRET = 'sandbox-smoke-test-secret-not-for-production-use-only-testing';
process.env.JWT_REFRESH_SECRET = 'sandbox-smoke-test-secret-not-for-production-use-only-testing-2';
const { Test } = require('@nestjs/testing');
const { Pool } = require('pg');
const { AppModule } = require('../src/app.module');
const { PrismaService } = require('../src/prisma/prisma.service');

const pool = new Pool({ host: 'localhost', port: 5432, user: 'ngdh', password: 'changeme', database: 'ngdh' });

class PgShim {
  course = {
    findMany: async ({ where, include }: any) => {
      const { rows } = await pool.query(`SELECT * FROM courses WHERE "isPublished" = $1`, [where?.isPublished ?? true]);
      if (include?.cohorts) for (const r of rows) r.cohorts = [];
      return rows;
    },
    findUnique: async ({ where, include }: any) => {
      const { rows } = await pool.query(`SELECT * FROM courses WHERE slug = $1`, [where.slug]);
      const c = rows[0] ?? null;
      if (c && include?.cohorts) c.cohorts = [];
      return c;
    },
  };
  blogPost = {
    findMany: async () => (await pool.query(`SELECT * FROM blog_posts WHERE "isPublished" = true`)).rows,
    findUnique: async ({ where }: any) => (await pool.query(`SELECT * FROM blog_posts WHERE slug = $1`, [where.slug])).rows[0] ?? null,
  };
  $queryRaw = async (strings: TemplateStringsArray, ...values: any[]) => {
    let text = strings[0];
    values.forEach((v, i) => { text += '$' + (i + 1) + strings[i + 1]; });
    return (await pool.query(text, values)).rows;
  };
}

async function main() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService).useClass(PgShim as any).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  await app.listen(0);
  const url = await app.getUrl();
  console.log(`1. Real AppModule booted on ${url}`);

  await pool.query(`INSERT INTO courses (id, slug, title, description, level, "durationWeeks", "isPublished")
    VALUES ('44444444-4444-4444-4444-444444444444','graphql-smoke-course','GraphQL Smoke Test Course','Proves the GraphQL layer.','BEGINNER',6,true) ON CONFLICT DO NOTHING`);

  const gql = (query: string) => fetch(`${url}/graphql`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) });

  const res = await gql('{ courses { id title slug level } }');
  const body: any = await res.json();
  const ok = res.status === 200 && body.data?.courses?.some((c: any) => c.slug === 'graphql-smoke-course');
  console.log(`2. Anonymous query: HTTP ${res.status}, rows: ${body.data?.courses?.length ?? 'none'} -> ${ok ? 'PASS' : 'FAIL'}`);
  if (!ok) { console.log(JSON.stringify(body)); process.exitCode = 1; }

  const miss: any = await (await gql('{ courseBySlug(slug: "does-not-exist") { id } }')).json();
  const missOk = miss.data && miss.data.courseBySlug === null && !miss.errors;
  console.log(`3. Unknown slug resolves to null, no error -> ${missOk ? 'PASS' : 'FAIL'}`);
  if (!missOk) process.exitCode = 1;

  let throttled = false;
  for (let i = 0; i < 110 && !throttled; i++) {
    const b: any = await (await gql('{ courses { id } }')).json();
    throttled = !!b.errors?.some((e: any) => /too many requests/i.test(e.message));
  }
  console.log(`4. Rate limiting fires on /graphql after the 100/min default (errors[] in a 200 body, per GraphQL convention) -> ${throttled ? 'PASS' : 'FAIL'}`);
  if (!throttled) process.exitCode = 1;

  await pool.query(`DELETE FROM courses WHERE id = '44444444-4444-4444-4444-444444444444'`);
  await app.close();
  await pool.end();
}
main().catch((e) => { console.error('smoke test crashed:', e); process.exit(1); });
