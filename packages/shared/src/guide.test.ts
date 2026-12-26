import { describe, expect, it } from "vitest";
import { guideMetaSchema } from "./guide.ts";

const meta = { slug: "requests", title: { en: "Requests" }, summary: "s", group: "basics", order: 1, related: ["track/05-routes-and-methods", "foundation/06-json"] };
const parses = (over: object) => guideMetaSchema.safeParse({ ...meta, ...over }).success;

describe("guideMetaSchema", () => {
  it("accepts a guide, with or without related lessons", () => {
    expect(parses({})).toBe(true);
    expect(parses({ related: [] })).toBe(true);
  });

  it("rejects an unknown group, an order below 1 and a related entry that is not track/ or foundation/", () => {
    expect(parses({ group: "misc" })).toBe(false);
    expect(parses({ order: 0 })).toBe(false);
    expect(parses({ related: ["lessons/x"] })).toBe(false);
  });
});
