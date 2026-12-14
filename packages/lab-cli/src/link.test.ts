import { afterEach, describe, expect, it } from "vitest";
import { fakeApi } from "./fakeApi.ts";
import { formatUserCode, linkComputer } from "./link.ts";

let api: Awaited<ReturnType<typeof fakeApi>>;
afterEach(() => api.close());

const run = (lines: string[]) =>
  linkComputer({ apiBase: api.url, webBase: "http://web.test", deviceName: "my-pc", out: (l) => lines.push(l), sleep: async () => {} });

describe("linkComputer", () => {
  it("polls 202, 202, 200 and returns the token", async () => {
    api = await fakeApi({ tokenAnswers: [202, 202, 200] });
    const lines: string[] = [];
    expect(await run(lines)).toEqual({ token: "tok-123" });
    expect(api.seen.filter((s) => s.url.endsWith("/link/token"))).toHaveLength(3);
    expect(api.seen[0]!.body).toEqual({ deviceName: "my-pc" });
    expect(lines[0]).toBe("Open http://web.test/lab/link and enter the code ABCD-2345");
    expect(lines[1]).toContain("10 minutes");
  });
  it("stops with the expiry message on a 410", async () => {
    api = await fakeApi({ tokenAnswers: [202, 410] });
    expect(await run([])).toEqual({ error: "This code has expired. Run the command again." });
  });
  it("says plainly when the link limit is reached", async () => {
    api = await fakeApi({ startStatus: 429 });
    expect(await run([])).toEqual({ error: "Too many link requests from this network. Try again in an hour." });
  });
  it("stops when Ctrl+C aborts the wait", async () => {
    api = await fakeApi({ tokenAnswers: [202] });
    const controller = new AbortController();
    const result = await linkComputer({
      apiBase: api.url,
      webBase: api.url,
      deviceName: "pc",
      out: () => controller.abort(),
      signal: controller.signal,
    });
    expect("error" in result).toBe(true);
  });
  it("formats the code with a dash", () => {
    expect(formatUserCode("ABCD2345")).toBe("ABCD-2345");
  });
});
