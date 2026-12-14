import { describe, expect, it } from "vitest";
import { formatCheck, summaryLine, useColor } from "./output.ts";

describe("output", () => {
  const ok = { name: "Health answers", ok: true, message: "GET /health answered 200" };
  const bad = { name: "Unknown paths answer 404", ok: false, message: "GET /nope should answer 404, got 200" };

  it("prints plain PASS and FAIL without colour", () => {
    expect(formatCheck(ok, false)).toBe("PASS Health answers — GET /health answered 200");
    expect(formatCheck(bad, false)).toBe("FAIL Unknown paths answer 404 — GET /nope should answer 404, got 200");
  });
  it("prints a tick and a cross in colour", () => {
    expect(formatCheck(ok, true)).toContain("✓");
    expect(formatCheck(ok, true)).toContain("\u001b[32m");
    expect(formatCheck(bad, true)).toContain("✗");
    expect(formatCheck(bad, true)).toContain("\u001b[31m");
  });
  it("names the check on skipped lines too", () => {
    const skipped = { name: "GET /todos lists it", ok: false, message: "skipped: an earlier check failed" };
    expect(formatCheck(skipped, false)).toBe("FAIL GET /todos lists it — skipped: an earlier check failed");
  });
  it("uses colour only on a TTY with NO_COLOR unset", () => {
    expect(useColor({}, true)).toBe(true);
    expect(useColor({}, false)).toBe(false);
    expect(useColor({ NO_COLOR: "1" }, true)).toBe(false);
  });
  it("sums up the checks", () => {
    expect(summaryLine([ok, bad, ok])).toBe("2 of 3 checks passed");
  });
});
