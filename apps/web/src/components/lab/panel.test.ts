import { describe, expect, it } from "vitest";
import { challenges } from "@backstack/challenges";
import { panelRows } from "./panel";

describe("panelRows", () => {
  it("lists every challenge in lesson order, passed or not", () => {
    const rows = panelRows([]);
    expect(rows.map((r) => r.slug)).toEqual(challenges.map((c) => c.slug));
    expect(rows.every((r) => r.passedAt === null)).toBe(true);
  });

  it("marks passed challenges with the date and ignores unknown slugs", () => {
    const rows = panelRows([
      { challenge: "02-echo-json", version: 1, passedAt: "2026-12-13T10:00:00.000Z" },
      { challenge: "no-such-challenge", version: 1, passedAt: "2026-12-14T10:00:00.000Z" },
    ]);
    expect(rows.find((r) => r.slug === "02-echo-json")?.passedAt).toBe("2026-12-13T10:00:00.000Z");
    expect(rows.filter((r) => r.passedAt !== null)).toHaveLength(1);
    expect(rows).toHaveLength(challenges.length);
  });

  it("counts passed challenges", () => {
    const rows = panelRows([
      { challenge: "01-health-check", version: 1, passedAt: "2026-12-12T10:00:00.000Z" },
      { challenge: "03-validate-input", version: 1, passedAt: "2026-12-14T10:00:00.000Z" },
    ]);
    expect(rows.filter((r) => r.passedAt !== null).length).toBe(2);
  });
});
