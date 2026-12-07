import { execFileSync } from 'node:child_process';
import { loadEnv } from 'vite';

// Applies pending Prisma migrations to the test database before the e2e suite runs.
// `migrate deploy` only applies new migrations; it never resets or drops data.
export default function setup(): void {
  const apiDir = `${import.meta.dirname}/..`;
  const url = loadEnv('test', apiDir, '').DATABASE_URL_TEST;
  if (!url) {
    throw new Error(
      'DATABASE_URL_TEST is not set. Copy apps/api/.env.example to apps/api/.env and run `npm run db:up`.',
    );
  }
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: apiDir,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: '1' },
  });
}
