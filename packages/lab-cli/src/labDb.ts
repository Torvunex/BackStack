import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import type { Transport } from "@backstack/challenges";

type Parts = { host: string; port: string; database: string };

const LOOPBACK = new Set(["", "localhost", "127.0.0.1", "::1", "[::1]"]);

/** One spelling per machine: loopback names collapse, and a Neon pooled host becomes its direct host. */
function canonicalHost(hostname: string): string {
  const host = hostname.toLowerCase();
  if (LOOPBACK.has(host)) return "localhost";
  if (host.endsWith(".neon.tech")) return host.replace(/^([^.]+?)-pooler(?=\.)/, "$1");
  return host;
}

function parts(url: string): Parts | undefined {
  try {
    const u = new URL(url);
    return {
      host: canonicalHost(u.hostname),
      port: u.port || "5432",
      database: decodeURIComponent(u.pathname.replace(/^\/+/, "")),
    };
  } catch {
    return undefined;
  }
}

/** Same host, port (default 5432) and database name. Credentials and query are ignored. An address that cannot be read counts as the same, so the caller refuses. */
export function sameDatabase(a: string, b: string): boolean {
  const x = parts(a);
  const y = parts(b);
  if (!x || !y) return true;
  return x.host === y.host && x.port === y.port && x.database === y.database;
}

/** "<dbname> on <host>", safe to print: it never includes the password. */
export function describeDb(url: string): string {
  const p = parts(url);
  if (!p) return "an address that could not be read";
  return p.database ? `${p.database} on ${p.host}` : `the default database on ${p.host}`;
}

const CONNECT_MS = 10000;

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>, connectMs = CONNECT_MS): Promise<T> {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: connectMs, query_timeout: 30000 });
  try {
    await client.connect();
  } catch (e) {
    await client.end().catch(() => {});
    const why = e instanceof Error ? e.message : String(e);
    throw /timeout/i.test(why) ? new Error(`the database did not answer within ${Math.round(connectMs / 1000)} s. Check the address and your network`) : e;
  }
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
export function sqlTransport(url: string, connectMs = CONNECT_MS): NonNullable<Transport["sql"]> {
  return (q, params) => withClient(url, async (client) => ({ rows: (await client.query(q, params)).rows }), connectMs);
}

function parseEnvFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2]!.trim();
    const quoted = /^(["'])(.*)\1/.exec(value);
    if (quoted) value = quoted[2]!;
    else value = value.replace(/\s+#.*$/, "");
    out[m[1]!] = value;
  }
  return out;
}

/** Reads LAB_DATABASE_URL and DATABASE_URL from env first, then from dir/.env. The values are never printed. */
export function readLabDatabaseUrl(
  dir: string,
  env: Record<string, string | undefined>,
): { lab?: string; main?: string; mains: string[] } {
  let file: Record<string, string> = {};
  try {
    file = parseEnvFile(fs.readFileSync(path.join(dir, ".env"), "utf8"));
  } catch {
    /* no .env file */
  }
  const pick = (key: string) => env[key] || file[key] || undefined;
  const lab = pick("LAB_DATABASE_URL");
  const main = pick("DATABASE_URL");
  const mains = [...new Set([env.DATABASE_URL, file.DATABASE_URL].filter((v): v is string => !!v))];
  return { ...(lab ? { lab } : {}), ...(main ? { main } : {}), mains };
}

/** A stable key for "this database" (host, port, name), safe to store: it is a hash and never holds credentials. */
export function databaseKey(url: string): string {
  const p = parts(url);
  return createHash("sha256").update(p ? `${p.host}/${p.port}/${p.database}` : url).digest("hex");
}
