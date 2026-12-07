import { baseDatabaseUrl, cloneTemplate, dropDatabase } from './test-database.js';

// Runs before each e2e test file, in that file's own process, before the file is imported.
// Everything in the file (Prisma clients, the NestJS app) reads DATABASE_URL and therefore
// uses this private copy of the migrated template.
const baseUrl = baseDatabaseUrl();
const database = await cloneTemplate(baseUrl);
process.env.DATABASE_URL = database.url;

afterAll(async () => {
  await dropDatabase(baseUrl, database.name);
});
