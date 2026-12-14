import pg from "pg";

/** The local Docker Postgres, the same default apps/api uses. */
const BASE = process.env.DATABASE_URL ?? "postgres://backstack:backstack_dev_password@localhost:5432/backstack_db";

function withDatabase(name: string): string {
  const u = new URL(BASE);
  u.pathname = `/${name}`;
  return u.toString();
}

/** Creates the local database when missing and returns its URL. Refuses a non-local host. */
export async function ensureLocalDb(name: string): Promise<string> {
  const host = new URL(BASE).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
    throw new Error(`Refusing to run Lab database tests: host "${host}" is not local.`);
  }
  const admin = new pg.Client({ connectionString: BASE });
  await admin.connect();
  try {
    const found = await admin.query("select 1 from pg_database where datname = $1", [name]);
    if (found.rowCount === 0) await admin.query(`create database "${name}"`);
  } finally {
    await admin.end();
  }
  return withDatabase(name);
}
