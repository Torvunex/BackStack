import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import type { Transport } from "@backstack/challenges";

type Parts = { host: string; port: string; database: string };

function parts(url: string): Parts | undefined {
  try {
    const u = new URL(url);
    return {
      host: u.hostname.toLowerCase(),
      port: u.port || "5432",
      database: decodeURIComponent(u.pathname.replace(/^\/+/, "")),
    };
  } catch {
    return undefined;
  }
}

/** Same host, port (default 5432) and database name. Credentials and query are ignored. */
export function sameDatabase(a: string, b: string): boolean {
  const x = parts(a);
  const y = parts(b);
  if (!x || !y) return a.trim() === b.trim();
  return x.host === y.host && x.port === y.port && x.database === y.database;
}

/** "<dbname> on <host>", safe to print: it never includes the password. */
export function describeDb(url: string): string {
  const p = parts(url);
  return p ? `${p.database} on ${p.host}` : "an address that could not be read";
}

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** Drops every table in the public schema, then runs the challenge's setup SQL. */
export async function prepareLabDb(url: string, setupSql: string): Promise<void> {
  await withClient(url, async (client) => {
    const { rows } = await client.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public'");
    for (const { tablename } of rows) await client.query(`drop table if exists public.${quoteIdent(tablename)} cascade`);
    await client.query(setupSql);
  });
}

/** Runs the engine's sql steps against the Lab database, on a fresh connection each time. */
export function sqlTransport(url: string): NonNullable<Transport["sql"]> {
  return (q, params) => withClient(url, async (client) => ({ rows: (await client.query(q, params)).rows }));
}

function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2]!.trim();
    if (/^(["']).*\1$/.test(value) && value.length >= 2) value = value.slice(1, -1);
    out[m[1]!] = value;
  }
  return out;
}

/** Reads LAB_DATABASE_URL and DATABASE_URL from env first, then from dir/.env. The values are never printed. */
export function readLabDatabaseUrl(dir: string, env: Record<string, string | undefined>): { lab?: string; main?: string } {
  let file: Record<string, string> = {};
  try {
    file = parseEnvFile(fs.readFileSync(path.join(dir, ".env"), "utf8"));
  } catch {
    /* no .env file */
  }
  const pick = (key: string) => env[key] || file[key] || undefined;
  const lab = pick("LAB_DATABASE_URL");
  const main = pick("DATABASE_URL");
  return { ...(lab ? { lab } : {}), ...(main ? { main } : {}) };
}
