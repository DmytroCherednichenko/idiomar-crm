import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../features/identity/auth/password.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { DatabaseNotEmptyError, SeedScale, seedDatabase } from './seed.js';

/**
 * Seeds DATABASE_URL with demo data. Run through `npm run db:seed`, or automatically by
 * `npx prisma migrate reset`.
 *
 * Environment:
 * - SEED_PASSWORD: password for every seeded account. Required unless the database is
 *   on this machine, where it defaults to a public demo password.
 * - SEED_SCALE: `demo` (default) or `load`, which adds background tutors for load tests.
 * - SEED_LOAD_TUTORS: how many background tutors `load` adds (default 40).
 * - SEED_NOW: ISO date-time to generate the data around (default: now).
 */
const DEMO_PASSWORD = 'idiomar-demo';

function isLocal(url: string): boolean {
  return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(new URL(url).hostname);
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error('DATABASE_URL is not set. Copy apps/api/.env.example to apps/api/.env.');
  const password = process.env.SEED_PASSWORD ?? (isLocal(url) ? DEMO_PASSWORD : undefined);
  if (!password) {
    throw new Error('SEED_PASSWORD is required when the database is not on this machine.');
  }
  const scaleSetting = process.env.SEED_SCALE ?? 'demo';
  if (scaleSetting !== 'demo' && scaleSetting !== 'load') {
    throw new Error(`Unknown SEED_SCALE: ${scaleSetting}`);
  }
  const scale: SeedScale = scaleSetting;
  const now = process.env.SEED_NOW ? new Date(process.env.SEED_NOW) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error(`Invalid SEED_NOW: ${process.env.SEED_NOW}`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const started = Date.now();
    // All accounts share one password, so one hash serves them all.
    const summary = await seedDatabase(prisma, {
      passwordHash: await hashPassword(password),
      now,
      scale,
      loadTutorCount: process.env.SEED_LOAD_TUTORS
        ? Number(process.env.SEED_LOAD_TUTORS)
        : undefined,
    });
    console.log(`Seeded (${scale}) in ${((Date.now() - started) / 1000).toFixed(1)} s:`);
    console.table(summary);
    console.log(
      'Log in as english.tutor@example.com or spanish.tutor@example.com' +
        (process.env.SEED_PASSWORD
          ? ' with SEED_PASSWORD.'
          : ` with the password "${DEMO_PASSWORD}".`),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof DatabaseNotEmptyError ? error.message : error);
  process.exitCode = 1;
});
