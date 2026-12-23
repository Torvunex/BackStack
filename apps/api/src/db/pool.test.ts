import { describe, test, expect, vi } from "vitest";
import pg from "pg";
import { logPoolErrors } from "./index.js";

describe("database pool errors", () => {
  test("a dropped idle connection is logged, not thrown", () => {
    const pool = new pg.Pool({ connectionString: "postgres://u:p@localhost:5432/none" });
    const log = vi.fn();
    logPoolErrors(pool, log);
    const dropped = Object.assign(new Error("terminating connection due to administrator command"), { code: "57P01" });
    // With no listener, Node throws an 'error' event and the API process exits.
    expect(() => pool.emit("error", dropped)).not.toThrow();
    expect(log).toHaveBeenCalledWith("Database connection dropped:", "57P01 terminating connection due to administrator command");
  });
});
