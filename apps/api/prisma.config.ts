import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL comes from apps/api/.env (or the environment, which wins).
// `prisma generate` does not need a database, so a missing URL is allowed here.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
