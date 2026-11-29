import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { env } from "../config/env";
import * as schema from "./schema";

export const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
});

export const db = drizzle(pool, { schema });

export async function checkDbHealth() {
    const result = await pool.query<{ now: string }>("SELECT NOW() AS now");
    return result.rows[0]?.now;
}