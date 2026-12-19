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
    // Once per run: migrate a template database (test/global-setup.ts).
    globalSetup: ['./test/global-setup.ts'],
    // Per test file: clone the template into a private database and set DATABASE_URL to it.
    setupFiles: ['./test/support/database.setup.ts'],
    // DATABASE_URL_TEST is the base (admin) database; tests never write to it.
    env: {
      ...(env.DATABASE_URL_TEST ? { DATABASE_URL_TEST: env.DATABASE_URL_TEST } : {}),
      // Fixed values so AppModule's environment validation passes in tests and in CI.
      JWT_SECRET: 'test-only-jwt-secret-with-more-than-32-chars',
      REGISTRATION_MODE: 'code',
      REGISTRATION_CODE: 'test-registration-code',
    },
  },
});
