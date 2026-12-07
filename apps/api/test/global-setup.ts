import { execFileSync } from 'node:child_process';
import { loadEnv } from 'vite';
import {
  createEmptyDatabase,
  dropHarnessDatabases,
  templateName,
  urlForDatabase,
} from './support/test-database.js';

const apiDir = `${import.meta.dirname}/..`;

/**
 * Runs once per `npm run test:e2e`: rebuilds the template database from all migrations.
 * Each test file then works on its own copy (see support/database.setup.ts).
 * Returns the teardown, which drops the template and any leftover copies.
 */
export default async function setup(): Promise<() => Promise<void>> {
  const baseUrl = process.env.DATABASE_URL_TEST ?? loadEnv('test', apiDir, '').DATABASE_URL_TEST;
  if (!baseUrl) {
    throw new Error(
      'DATABASE_URL_TEST is not set. Copy apps/api/.env.example to apps/api/.env and run `npm run db:up`.',
    );
  }

  await dropHarnessDatabases(baseUrl);
  const template = templateName(baseUrl);
  await createEmptyDatabase(baseUrl, template);
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: apiDir,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      DATABASE_URL: urlForDatabase(baseUrl, template),
      PRISMA_HIDE_UPDATE_MESSAGE: '1',
    },
  });

  return () => dropHarnessDatabases(baseUrl);
}
