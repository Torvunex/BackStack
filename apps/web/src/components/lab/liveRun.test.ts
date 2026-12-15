import { describe, expect, it } from "vitest";
import { paneFor, pollDelay, rowsFor, shouldRefresh, summaryFor, type LiveRun } from "./liveRun";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;

const run = (status: LiveRun["status"], ageMs: number, checks: LiveRun["checks"] = []): LiveRun => ({
  status,
  checks,
  deviceName: "Rafi's laptop",
  startedAt: ago(ageMs + 5_000),
  updatedAt: ago(ageMs),
});
const ok = (name: string) => ({ name, ok: true, message: "" });
const bad = (name: string, message: string) => ({ name, ok: false, message });

describe("paneFor", () => {
  it("no run shows the command", () => {
    expect(paneFor(null, NOW)).toBe("run");
  });
  it("a running run shows the running pane", () => {
    expect(paneFor(run("running", 1_000), NOW)).toBe("running");
  });
  it("a running run stays running however old; the API already turned stale ones into stopped", () => {
    expect(paneFor(run("running", 30 * MIN), NOW)).toBe("running");
  });
  it("a run that finished a minute ago shows its result", () => {
    expect(paneFor(run("passed", MIN), NOW)).toBe("result");
    expect(paneFor(run("stopped", MIN), NOW)).toBe("result");
    expect(paneFor(run("failed", MIN), NOW)).toBe("result");
  });
  it("a run that finished 11 minutes ago is not a fresh result", () => {
    expect(paneFor(run("failed", 11 * MIN), NOW)).toBe("run");
    expect(paneFor(run("passed", 11 * MIN), NOW)).toBe("run");
  });
});

describe("rowsFor", () => {
  const names = ["a", "b", "c", "d"];
  it("is all pending with no run", () => {
    expect(rowsFor(names, null).map((r) => r.state)).toEqual(["pending", "pending", "pending", "pending"]);
    expect(rowsFor(names, null).map((r) => r.name)).toEqual(names);
  });
  it("marks finished checks and leaves the rest pending", () => {
    const rows = rowsFor(names, run("running", 1_000, [ok("a"), ok("b")]));
    expect(rows.map((r) => r.state)).toEqual(["pass", "pass", "pending", "pending"]);
  });
  it("a failed check carries its message, and a skipped one is skipped", () => {
    const rows = rowsFor(
      names,
      run("failed", 1_000, [ok("a"), bad("b", "GET /b: got 500"), bad("c", "skipped: an earlier check failed"), bad("d", "skipped: an earlier check failed")]),
    );
    expect(rows.map((r) => r.state)).toEqual(["pass", "fail", "skipped", "skipped"]);
    expect(rows[1]!.message).toBe("GET /b: got 500");
  });
  it("always has one row per step, whatever the run holds", () => {
    expect(rowsFor(names, run("running", 1_000, [ok("a")]))).toHaveLength(4);
  });
});

describe("summaryFor", () => {
  it("counts the passed rows", () => {
    const rows = rowsFor(["a", "b", "c", "d", "e"], run("running", 1_000, [ok("a"), ok("b"), ok("c")]));
    expect(summaryFor(rows)).toBe("3 of 5 checks passed");
  });
  it("says 0 of N before anything has passed", () => {
    expect(summaryFor(rowsFor(["a", "b"], null))).toBe("0 of 2 checks passed");
  });
});

describe("pollDelay", () => {
  it("does not poll while the tab is hidden", () => {
    expect(pollDelay(run("running", 1_000), false)).toBeNull();
    expect(pollDelay(null, false)).toBeNull();
  });
  it("polls every second while running", () => {
    expect(pollDelay(run("running", 1_000), true)).toBe(1000);
  });
  it("polls every 3 seconds otherwise", () => {
    expect(pollDelay(run("passed", MIN), true)).toBe(3000);
    expect(pollDelay(null, true)).toBe(3000);
  });
});

describe("shouldRefresh", () => {
  it("refreshes when a run goes from running to passed", () => {
    expect(shouldRefresh(run("running", 2_000), run("passed", 0))).toBe(true);
  });
  it("refreshes when a passed run shows up that the page never saw running (a fast run between two polls)", () => {
    expect(shouldRefresh(null, run("passed", 0))).toBe(true);
    expect(shouldRefresh(run("failed", MIN), run("passed", 0))).toBe(true);
  });
  it("refreshes for a new passed run after an earlier passed one, not for the same one again", () => {
    const first = run("passed", 5 * MIN);
    expect(shouldRefresh(first, run("passed", 0))).toBe(true);
    expect(shouldRefresh(first, { ...first })).toBe(false);
  });
  it("does not refresh for runs that have not passed", () => {
    expect(shouldRefresh(null, null)).toBe(false);
    expect(shouldRefresh(null, run("running", 0))).toBe(false);
    expect(shouldRefresh(run("running", 2_000), run("failed", 0))).toBe(false);
    expect(shouldRefresh(run("running", 2_000), run("stopped", 0))).toBe(false);
  });
});
