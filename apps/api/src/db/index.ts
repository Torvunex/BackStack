import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

const url =
  process.env.DATABASE_URL ?? "postgres://backstack:backstack_dev_password@localhost:5432/backstack_db";

export const pool = new pg.Pool({ connectionString: url });
export const db = drizzle(pool, { schema });
export type Db = typeof db;
