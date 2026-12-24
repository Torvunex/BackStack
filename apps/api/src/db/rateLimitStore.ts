import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { ClientRateLimitInfo, IncrementResponse, Options, Store } from "express-rate-limit";
import type { Db } from "./index.js";

type Row = { hits: number; reset_at: Date };

/**
 * express-rate-limit store backed by the `rate_limits` table, so counts survive restarts. One store per
 * limiter: `name` keeps limiters that share a visitor key (the IP) apart. Keys are hashed before they are
 * stored. All times come from the database clock, so every API instance agrees on when a window ends.
 */
export class PgRateLimitStore implements Store {
  localKeys = false;
  private windowMs = 60_000;

  constructor(
    private readonly db: Db,
    private readonly name: string,
  ) {}

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  private rowKey(key: string) {
    return `${this.name}:${createHash("sha256").update(key).digest("hex")}`;
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const { rows } = await this.db.execute<Row>(
      sql`select hits, reset_at from rate_limits where key = ${this.rowKey(key)} and reset_at > now()`,
    );
    return rows[0] ? { totalHits: rows[0].hits, resetTime: new Date(rows[0].reset_at) } : undefined;
  }

  /** One statement, so hits that arrive together are each counted and can't both start a fresh window. */
  async increment(key: string): Promise<IncrementResponse> {
    const { rows } = await this.db.execute<Row>(sql`
      insert into rate_limits (key, hits, reset_at)
      values (${this.rowKey(key)}, 1, now() + ${this.windowMs} * interval '1 millisecond')
      on conflict (key) do update set
        hits = case when rate_limits.reset_at <= now() then 1 else rate_limits.hits + 1 end,
        reset_at = case when rate_limits.reset_at <= now() then excluded.reset_at else rate_limits.reset_at end
      returning hits, reset_at`);
    return { totalHits: rows[0]!.hits, resetTime: new Date(rows[0]!.reset_at) };
  }

  async decrement(key: string) {
    await this.db.execute(
      sql`update rate_limits set hits = greatest(hits - 1, 0) where key = ${this.rowKey(key)} and reset_at > now()`,
    );
  }

  async resetKey(key: string) {
    await this.db.execute(sql`delete from rate_limits where key = ${this.rowKey(key)}`);
  }
}

/** Counters whose window has ended are never read again; returns how many were deleted. */
export async function deleteExpiredRateLimits(db: Db): Promise<number> {
  const res = await db.execute(sql`delete from rate_limits where reset_at <= now()`);
  return res.rowCount ?? 0;
}
