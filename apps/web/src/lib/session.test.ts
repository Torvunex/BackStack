import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
let cookieValue: string | undefined;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => (n === "bs_session" && cookieValue ? { value: cookieValue } : undefined) }),
}));
// cache() memoises per request; in tests we want a fresh call each time.
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }));

import { getOnboarding, getProgress, getSession } from "./session";

const user = { id: "u", email: "e", displayName: "d", timezone: "UTC", xp: 0, language: "en", theme: "light", onboarded: true };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => { cookieValue = "tok"; });
afterEach(() => vi.unstubAllGlobals());

describe("getSession", () => {
  it("is signedOut without a cookie, without calling the API", async () => {
    cookieValue = undefined;
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await getSession()).toEqual({ status: "signedOut" });
    expect(f).not.toHaveBeenCalled();
  });
  it("is signedOut on 401", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(401, {})));
    expect(await getSession()).toEqual({ status: "signedOut" });
  });
  it("is signedIn on 200", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { user })));
    expect(await getSession()).toEqual({ status: "signedIn", user });
  });
  it("is unknown on network error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await getSession()).toEqual({ status: "unknown" });
  });
  it("is unknown on 503", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(503, {})));
    expect(await getSession()).toEqual({ status: "unknown" });
  });
});

describe("getProgress", () => {
  it("returns progress on 200 and null on failure", async () => {
    const p = { completed: ["a"], skipped: [], streak: 2 };
    vi.stubGlobal("fetch", vi.fn(async () => json(200, p)));
    expect(await getProgress()).toEqual(p);
    vi.stubGlobal("fetch", vi.fn(async () => json(503, {})));
    expect(await getProgress()).toBeNull();
  });
});

describe("getOnboarding", () => {
  const row = {
    goal: "career", goalOther: null, experience: "none", weeklyTime: "1h", startChoice: "beginning",
    offeredAt: "2026-12-01T00:00:00Z", completedAt: "2026-12-01T00:01:00Z", skippedAt: null,
  };
  it("returns the saved row, or null when there is none", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { onboarding: row })));
    expect(await getOnboarding()).toEqual({ status: "ok", onboarding: row });
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { onboarding: null })));
    expect(await getOnboarding()).toEqual({ status: "ok", onboarding: null });
  });
  it("reports unavailable when the API fails, so pages don't show 'Not answered'", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(500, {})));
    expect(await getOnboarding()).toEqual({ status: "unavailable" });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    expect(await getOnboarding()).toEqual({ status: "unavailable" });
  });
});
