import { describe, expect, it } from "vitest";
import { challengeSchema } from "./schema.ts";
import { describeRequest } from "./engine.ts";

const base = {
  slug: "01-x",
  version: 1,
  title: "X",
  lesson: { slug: "04", title: "L" },
  help: "own",
  summary: "s",
  needsDatabase: false,
  steps: [{ kind: "http", name: "n", request: { method: "GET", path: "/health" }, expect: { status: 200 } }],
};
const ok = (o: object) => challengeSchema.safeParse({ ...base, ...o }).success;

describe("challengeSchema", () => {
  it("accepts a minimal challenge", () => expect(ok({})).toBe(true));

  it("starter required iff help is starter", () => {
    const starter = { node: "n", python: "p", go: "g" };
    expect(ok({ help: "starter" })).toBe(false);
    expect(ok({ help: "starter", starter })).toBe(true);
    expect(ok({ help: "own", starter })).toBe(false);
    expect(ok({ help: "starter", starter: { node: "n", python: "p" } })).toBe(false);
  });

  it("hints (2-3) iff help is hints", () => {
    expect(ok({ help: "hints" })).toBe(false);
    expect(ok({ help: "hints", hints: ["a"] })).toBe(false);
    expect(ok({ help: "hints", hints: ["a", "b"] })).toBe(true);
    expect(ok({ help: "hints", hints: ["a", "b", "c", "d"] })).toBe(false);
    expect(ok({ help: "own", hints: ["a", "b"] })).toBe(false);
  });

  it("setupSql iff needsDatabase", () => {
    expect(ok({ needsDatabase: true })).toBe(false);
    expect(ok({ needsDatabase: true, setupSql: "select 1" })).toBe(true);
    expect(ok({ setupSql: "select 1" })).toBe(false);
  });

  it("accepts all body check shapes and rejects unknown ones", () => {
    const step = (body: unknown[]) => ({ kind: "http", name: "n", request: { method: "GET", path: "/" }, expect: { status: [400, 422], body } });
    expect(ok({ steps: [step([{ path: "", equals: 1 }, { path: "a", type: "array" }, { path: "a", length: 2 }, { path: "a", pluck: "b", equals: [1] }])] })).toBe(true);
    expect(ok({ steps: [step([{ path: "a", type: "date" }])] })).toBe(false);
  });
});

describe("describeRequest", () => {
  it("joins method and path", () => expect(describeRequest("get", "/nope")).toBe("GET /nope"));
});
