import { describe, expect, it } from "vitest";
import { parseTryIt } from "./schema";

const pickYaml = (over: { options?: string[]; answer?: number; questions?: number } = {}) => {
  const options = over.options ?? ["A", "B", "C"];
  const answer = over.answer ?? 1;
  const count = over.questions ?? 2;
  const q = [
    "  - q: Which one?",
    "    options:",
    ...options.map((o) => `      - ${o}`),
    `    answer: ${answer}`,
    "    why: Because.",
  ].join("\n");
  return ["kind: pick", "title: Pick one", "questions:", ...Array(count).fill(q)].join("\n");
};

describe("parseTryIt", () => {
  it("returns a pick spec for valid YAML", () => {
    const spec = parseTryIt(pickYaml());
    expect(spec.kind).toBe("pick");
    if (spec.kind !== "pick") throw new Error("unreachable");
    expect(spec.title).toBe("Pick one");
    expect(spec.questions).toHaveLength(2);
    expect(spec.questions[0]).toEqual({ q: "Which one?", options: ["A", "B", "C"], answer: 1, why: "Because." });
  });

  it("throws when answer is out of range", () => {
    expect(() => parseTryIt(pickYaml({ answer: 3 }))).toThrow(/tryit:/);
  });

  it("throws with fewer than 2 options", () => {
    expect(() => parseTryIt(pickYaml({ options: ["A"], answer: 0 }))).toThrow(/tryit:/);
  });

  it("throws with more than 4 options", () => {
    expect(() => parseTryIt(pickYaml({ options: ["A", "B", "C", "D", "E"] }))).toThrow(/tryit:/);
  });

  it("throws with fewer than 2 questions", () => {
    expect(() => parseTryIt(pickYaml({ questions: 1 }))).toThrow(/tryit:/);
  });

  it("throws with more than 4 questions", () => {
    expect(() => parseTryIt(pickYaml({ questions: 5 }))).toThrow(/tryit:/);
  });

  it("throws for an unknown kind", () => {
    expect(() => parseTryIt("kind: nope\ntitle: x")).toThrow(/tryit:/);
  });

  it("throws for broken YAML", () => {
    expect(() => parseTryIt("kind: pick\n  title: [unclosed\n: :")).toThrow(/tryit:/);
  });

  it("throws for a route task with empty methods", () => {
    const yaml = [
      "kind: route",
      "title: Routes",
      "tasks:",
      "  - task: Get a book",
      "    methods: []",
      "    path: /books/:id",
      "    hint: Think GET",
    ].join("\n");
    expect(() => parseTryIt(yaml)).toThrow(/tryit:/);
  });

  it("throws for sql with 0 tasks", () => {
    const yaml = ["kind: sql", "title: SQL", "intro: Hi", "setup: CREATE TABLE t(a);", "tasks: []"].join("\n");
    expect(() => parseTryIt(yaml)).toThrow(/tryit:/);
  });

  it("throws for json without expect", () => {
    const yaml = ["kind: json", "title: JSON", "task: Fix it", "start: '{}'"].join("\n");
    expect(() => parseTryIt(yaml)).toThrow(/tryit:/);
  });

  it("throws for cookie with empty sameSite", () => {
    const yaml = [
      "kind: cookie",
      "title: Cookie",
      "task: Set one",
      "name: sid",
      "value: abc",
      "sameSite: []",
    ].join("\n");
    expect(() => parseTryIt(yaml)).toThrow(/tryit:/);
  });

  it("accepts 1 to 5 route tasks and rejects 0 and 6", () => {
    const task = ["  - task: Get a book", "    methods: [GET]", "    path: /books/:id", "    hint: Think GET"].join("\n");
    const routeYaml = (n: number) =>
      ["kind: route", "title: Routes", n === 0 ? "tasks: []" : "tasks:", ...Array(n === 0 ? 0 : n).fill(task)].join("\n");
    expect(parseTryIt(routeYaml(1)).kind).toBe("route");
    expect(parseTryIt(routeYaml(5)).kind).toBe("route");
    expect(() => parseTryIt(routeYaml(0))).toThrow(/tryit:/);
    expect(() => parseTryIt(routeYaml(6))).toThrow(/tryit:/);
  });

  it("accepts 1 to 5 sql tasks and rejects 6", () => {
    const task = ["  - task: List all", "    answer: SELECT * FROM t", "    hint: Select star"].join("\n");
    const sqlYaml = (n: number) =>
      ["kind: sql", "title: SQL", "intro: Hi", "setup: CREATE TABLE t(a);", "tasks:", ...Array(n).fill(task)].join("\n");
    expect(parseTryIt(sqlYaml(1)).kind).toBe("sql");
    expect(parseTryIt(sqlYaml(5)).kind).toBe("sql");
    expect(() => parseTryIt(sqlYaml(6))).toThrow(/tryit:/);
  });
});
