import type { EventEmitter } from "node:events";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

const url =
  process.env.DATABASE_URL ?? "postgres://backstack:backstack_dev_password@localhost:5432/backstack_db";

/**
 * The pool emits 'error' when the database closes an idle connection, as Neon does each time its
 * compute suspends. With no listener Node throws that event and the whole API exits. Logging it is
 * enough: the pool drops the broken connection and opens a fresh one for the next query.
 */
export function logPoolErrors(pool: EventEmitter, log: (...args: unknown[]) => void = console.error) {
  pool.on("error", (err: Error & { code?: string }) => {
    log("Database connection dropped:", [err.code, err.message].filter(Boolean).join(" "));
  });
}

export const pool = new pg.Pool({ connectionString: url });
logPoolErrors(pool);
export const db = drizzle(pool, { schema });
export type Db = typeof db;
