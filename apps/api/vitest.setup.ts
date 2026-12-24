// Tests TRUNCATE tables. Refuse to run against anything but a local database.
const url = process.env.DATABASE_URL;
if (url) {
  const host = new URL(url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
    throw new Error(`Refusing to run tests: DATABASE_URL host "${host}" is not local.`);
  }
}

// Rate-limit counts now live in Postgres and outlast each app a test builds, so every test starts from zero.
import { afterAll, beforeEach } from "vitest";
import pg from "pg";

const setupPool = new pg.Pool({
  connectionString: url ?? "postgres://backstack:backstack_dev_password@localhost:5432/backstack_db",
  max: 1,
});
beforeEach(async () => {
  await setupPool.query("TRUNCATE rate_limits");
});
afterAll(async () => {
  await setupPool.end();
});
