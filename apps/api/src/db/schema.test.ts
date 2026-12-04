import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pool, db } from "./index.js";
import { users } from "./schema.js";

describe("schema", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  afterAll(async () => {
    await pool.end();
  });

  it("rejects emails that differ only by case", async () => {
    await db.insert(users).values({ email: "a@x.com", passwordHash: "h", displayName: "A", timezone: "UTC" });
    await expect(
      db.insert(users).values({ email: "A@X.com", passwordHash: "h", displayName: "B", timezone: "UTC" }),
    ).rejects.toThrow();
  });
});
