import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "./fakeApi.ts";
import { createRunReporter } from "./liveRun.ts";

let api: Awaited<ReturnType<typeof fakeApi>>;
afterEach(async () => {
  await api?.close();
});

const reporter = (extra: { timeoutMs?: number } = {}) =>
  createRunReporter({ apiBase: api.url, token: "tok", challenge: "01-health-check", version: 1, ...extra });
const checks = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `step ${i}`, ok: true, message: "" }));
const count = (s: { body: unknown }) => (s.body as { checks: unknown[] }).checks.length;

describe("createRunReporter", () => {
  it("sends the state to the run route with the bearer token", async () => {
    api = await fakeApi();
    const r = reporter();
    r.update("running", checks(1));
    await r.done();
    expect(api.runs()).toHaveLength(1);
    expect(api.runs()[0]).toMatchObject({
      method: "PUT",
      url: "/api/v1/lab/runs/01-health-check",
      auth: "Bearer tok",
      body: { version: 1, status: "running", checks: checks(1) },
    });
  });

  it("keeps order and drops superseded states, always ending on the newest", async () => {
    api = await fakeApi();
    const r = reporter();
    for (let i = 0; i <= 4; i++) r.update("running", checks(i));
    r.update("passed", checks(5));
    await r.done();
    const sent = api.runs().map(count);
    expect(sent).toEqual([...sent].sort((a, b) => a - b));
    expect(sent.at(-1)).toBe(5);
    expect(api.runs().at(-1)!.body).toMatchObject({ status: "passed" });
  });

  it("stops after the first failure", async () => {
    api = await fakeApi({ runStatus: 404 });
    const r = reporter();
    r.update("running", checks(0));
    await r.done();
    r.update("running", checks(1));
    r.update("passed", checks(2));
    await r.done();
    expect(api.runs()).toHaveLength(1);
  });

  it("a hanging API only delays done() by the timeout", async () => {
    api = await fakeApi({ runDelayMs: 600 });
    const r = reporter({ timeoutMs: 50 });
    const started = Date.now();
    r.update("running", checks(0));
    await r.done();
    expect(Date.now() - started).toBeLessThan(400);
  });

  it("never throws when the API is unreachable", async () => {
    api = await fakeApi();
    const url = api.url;
    await api.close();
    const r = createRunReporter({ apiBase: url, token: "tok", challenge: "01-health-check", version: 1 });
    r.update("running", []);
    await expect(r.done()).resolves.toBeUndefined();
  });

  it("cuts long messages to 300 characters", async () => {
    api = await fakeApi();
    const r = reporter();
    r.update("failed", [{ name: "step 0", ok: false, message: "x".repeat(900) }]);
    await r.done();
    expect((api.runs()[0]!.body as { checks: { message: string }[] }).checks[0]!.message).toHaveLength(300);
  });
});
