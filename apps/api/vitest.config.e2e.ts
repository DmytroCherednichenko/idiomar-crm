import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Reads apps/api/.env (and the process environment, which wins, e.g. in CI).
const env = loadEnv('test', import.meta.dirname, '');

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Migrates the test database before the suite (see test/global-setup.ts).
    globalSetup: ['./test/global-setup.ts'],
    // E2E tests run against the test database, never the dev one.
    env: env.DATABASE_URL_TEST ? { DATABASE_URL: env.DATABASE_URL_TEST } : {},
  },
});
