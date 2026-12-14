import { describe, expect, it } from "vitest";
import { challenges, type Challenge } from "@backstack/challenges";
import { SHOWCASE, taskDemo } from "./taskDemo";

const ch = (steps: Challenge["steps"]): Challenge =>
  ({ slug: "99-x", version: 1, title: "X", lesson: { slug: "l", title: "L" }, help: "own", summary: "s", needsDatabase: false, steps }) as Challenge;

describe("taskDemo", () => {
  it("every showcased step name exists in its challenge, so a rename fails here", () => {
    for (const [slug, name] of Object.entries(SHOWCASE)) {
      const c = challenges.find((x) => x.slug === slug);
      expect(c, slug).toBeDefined();
      expect(c!.steps.some((s) => s.name === name), `${slug}: ${name}`).toBe(true);
    }
  });

  it("gives every real challenge a demo", () => {
    for (const c of challenges) expect(taskDemo(c).request, c.slug).toMatch(/^(GET|POST|PATCH|PUT|DELETE) \//);
  });

  it("shows the request, the accepted status codes and the body checks", () => {
    const demo = taskDemo(challenges.find((c) => c.slug === "03-validate-input")!);
    expect(demo).toEqual({
      request: 'POST /todos {"title":""}',
      status: "400 or 422",
      tone: "warn",
      body: ['"error": <string>'],
    });
  });

  it("names a 200 by its words and marks it ok", () => {
    const demo = taskDemo(challenges.find((c) => c.slug === "01-health-check")!);
    expect(demo).toEqual({ request: "GET /health", status: "200 OK", tone: "ok", body: ['"status": "ok"'] });
  });

  it("shortens long bodies and fills in placeholders", () => {
    const demo = taskDemo(ch([{ kind: "http", name: "n", request: { method: "POST", path: "/x/{{id}}", body: { email: "asha-{{rand}}@example.com", password: "correct-horse-1" } }, expect: { status: 201 } }]));
    expect(demo.request.startsWith("POST /x/:id {")).toBe(true);
    expect(demo.request).not.toContain("{{");
    expect(demo.request.length).toBeLessThanOrEqual(60);
    expect(demo.request.endsWith("…")).toBe(true);
  });

  it("shortens long expected bodies too", () => {
    const demo = taskDemo(challenges.find((c) => c.slug === "02-echo-json")!);
    for (const line of demo.body) expect(line.length).toBeLessThanOrEqual(60);
  });

  it("skips database steps and falls back to the first HTTP step", () => {
    const demo = taskDemo(ch([
      { kind: "sql", name: "db", sql: "select 1" },
      { kind: "http", name: "h", request: { method: "DELETE", path: "/todos/1" }, expect: { status: 204, emptyBody: true } },
    ]));
    expect(demo).toEqual({ request: "DELETE /todos/1", status: "204 No Content", tone: "ok", body: [] });
  });
});
