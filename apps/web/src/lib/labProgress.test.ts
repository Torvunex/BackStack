import { describe, expect, it } from "vitest";
import { challenges } from "@backstack/challenges";
import { challengeNeighbours, labSummary } from "./labProgress";

describe("labSummary", () => {
  it("counts passed challenges and picks the first one not passed as next", () => {
    const s = labSummary(["01-health-check", "03-validate-input"]);
    expect(s).toMatchObject({ done: 2, total: 7 });
    expect(s.next?.slug).toBe("02-echo-json");
  });
  it("ignores slugs that are not challenges", () => {
    expect(labSummary(["01-health-check", "99-gone"]).done).toBe(1);
  });
  it("has no next once everything is passed", () => {
    const s = labSummary(challenges.map((c) => c.slug));
    expect(s.done).toBe(7);
    expect(s.next).toBeNull();
  });
  it("starts at the first challenge when nothing is passed", () => {
    expect(labSummary([]).next?.slug).toBe("01-health-check");
  });
});

describe("challengeNeighbours", () => {
  it("gives the challenges before and after", () => {
    const n = challengeNeighbours("02-echo-json");
    expect(n.prev?.slug).toBe("01-health-check");
    expect(n.next?.slug).toBe("03-validate-input");
  });
  it("has no prev for the first and no next for the last", () => {
    expect(challengeNeighbours("01-health-check").prev).toBeNull();
    expect(challengeNeighbours("07-admin-and-paging").next).toBeNull();
  });
});
