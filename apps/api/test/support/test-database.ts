import pg from 'pg';

/**
 * Database plumbing for the e2e harness.
 *
 * DATABASE_URL_TEST points at a base database (idiomar_test) that is used only as an
 * admin connection. Each run migrates `<base>_template` once; each test file then gets
 * `<base>_f_<random>`, a copy of the template, and drops it when it finishes.
 * Deleting a whole database bypasses the append-only triggers, so tests need no cleanup.
 */

const SAFE_NAME = /^[a-z0-9_]+$/;

function quoteName(name: string): string {
  if (!SAFE_NAME.test(name)) throw new Error(`Unsafe database name: ${name}`);
  return `"${name}"`;
}

export function baseDatabaseUrl(): string {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) {
    throw new Error(
      'DATABASE_URL_TEST is not set. Copy apps/api/.env.example to apps/api/.env and run `npm run db:up`.',
    );
  }
  return url;
}

/** Same server and credentials, different database. */
export function urlForDatabase(baseUrl: string, database: string): string {
  const url = new URL(baseUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

function baseName(baseUrl: string): string {
  return new URL(baseUrl).pathname.replace(/^\//, '');
}

export function templateName(baseUrl: string): string {
  return `${baseName(baseUrl)}_template`;
}

async function withAdminClient<T>(
  baseUrl: string,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: baseUrl });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Drops the template and any per-file databases left over by an interrupted run. */
export async function dropHarnessDatabases(baseUrl: string): Promise<void> {
  const base = baseName(baseUrl);
  await withAdminClient(baseUrl, async (client) => {
    const { rows } = await client.query<{ datname: string }>(
      `SELECT datname FROM pg_database WHERE datname = $1 OR datname LIKE $2`,
      [templateName(baseUrl), `${base}\\_f\\_%`],
    );
    for (const { datname } of rows) {
      await client.query(`DROP DATABASE IF EXISTS ${quoteName(datname)} WITH (FORCE)`);
    }
  });
}

export async function createEmptyDatabase(baseUrl: string, name: string): Promise<void> {
  await withAdminClient(baseUrl, (client) => client.query(`CREATE DATABASE ${quoteName(name)}`));
}

/** Creates a private copy of the migrated template and returns its URL. */
export async function cloneTemplate(baseUrl: string): Promise<{ name: string; url: string }> {
  const name = `${baseName(baseUrl)}_f_${process.pid}_${Math.random().toString(36).slice(2, 10)}`;
  await withAdminClient(baseUrl, (client) =>
    client.query(`CREATE DATABASE ${quoteName(name)} TEMPLATE ${quoteName(templateName(baseUrl))}`),
  );
  return { name, url: urlForDatabase(baseUrl, name) };
}

/** WITH (FORCE) also closes connections the test left open (PostgreSQL 13+). */
export async function dropDatabase(baseUrl: string, name: string): Promise<void> {
  await withAdminClient(baseUrl, (client) =>
    client.query(`DROP DATABASE IF EXISTS ${quoteName(name)} WITH (FORCE)`),
  );
}
