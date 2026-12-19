import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * Writes the OpenAPI document to a file, without listening or touching the database.
 * Run on the built app (`npm run openapi`), so the Swagger CLI plugin has added the DTO metadata.
 * The Angular types (apps/web/src/app/core/api/schema.d.ts) are generated from this file.
 *
 * Usage: node dist/core/openapi/generate-openapi.js <output.json>
 */
const output = process.argv[2];
if (!output) throw new Error('Usage: generate-openapi.js <output.json>');

// Configuration is validated at startup, so placeholders fill what is not set. Nothing uses them:
// Prisma connects lazily and no request is served.
process.env.DATABASE_URL ??= 'postgresql://openapi:openapi@localhost:5432/openapi';
process.env.JWT_SECRET ??= 'openapi-placeholder-secret-of-32-chars-or-more';
process.env.REGISTRATION_CODE ??= 'openapi-placeholder';

const { NestFactory } = await import('@nestjs/core');
const { AppModule } = await import('../../app.module.js');
const { createOpenApiDocument } = await import('./openapi.js');

const app = await NestFactory.create(AppModule, { logger: ['error'] });
// Same prefix as main.ts, so the document's paths match the served routes (/api/...).
app.setGlobalPrefix('api');
const document = createOpenApiDocument(app);
await app.close();

await writeFile(resolve(output), `${JSON.stringify(document, null, 2)}\n`);
console.log(`OpenAPI document written to ${output}`);
