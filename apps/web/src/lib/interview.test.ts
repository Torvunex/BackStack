import { describe, expect, it } from "vitest";
import { onboardingPutSchema } from "@backstack/shared";
import { answerLabel, destination, putBody, savesOnSkip, startOptions, stepOf, suggestedStart, weeksText } from "./interview";

describe("stepOf", () => {
  it("is the first unanswered question, then the start choice", () => {
    expect(stepOf({})).toBe(1);
    expect(stepOf({ goal: "job" })).toBe(2);
    expect(stepOf({ goal: "job", experience: "none" })).toBe(3);
    expect(stepOf({ goal: "job", experience: "none", weeklyTime: "1h" })).toBe(4);
  });
});

describe("suggestedStart", () => {
  it("suggests the first lesson to beginners", () => {
    expect(suggestedStart("none")).toBe("first");
    expect(suggestedStart("little")).toBe("first");
  });
  it("suggests skipping to people who already code", () => {
    expect(suggestedStart("programs")).toBe("skip");
    expect(suggestedStart("built-app")).toBe("skip");
  });
  it("has no suggestion without an experience answer", () => {
    expect(suggestedStart(undefined)).toBeNull();
  });
  it("suggests continuing when the learner was on the way to a lesson", () => {
    expect(suggestedStart("none", "/learn/03-x")).toBe("continue");
    expect(suggestedStart("built-app", "/learn/03-x")).toBe("continue");
  });
});

describe("startOptions", () => {
  it("offers first, skip and look by default", () => {
    expect(startOptions().map((o) => o.choice)).toEqual(["first", "skip", "look"]);
  });
  it("replaces the first lesson with the lesson the learner was opening", () => {
    const options = startOptions({ slug: "03-x", title: "HTTP" });
    expect(options.map((o) => o.choice)).toEqual(["continue", "skip", "look"]);
    expect(options[0]!.title).toBe("Continue to HTTP");
    expect(options.some((o) => o.choice === "first")).toBe(false);
  });
});

describe("destination", () => {
  it("maps each choice to its page", () => {
    expect(destination("first")).toBe("/learn/00-welcome");
    expect(destination("skip")).toBe("/learn?mode=skip");
    expect(destination("look")).toBe("/learn");
    expect(destination("continue", "/learn/03-x")).toBe("/learn/03-x");
  });
  it("never continues to another site", () => {
    expect(destination("continue", "//evil.com")).toBe("/learn");
    expect(destination("continue", "https://evil.com")).toBe("/learn");
    expect(destination("continue")).toBe("/learn");
  });
});

describe("weeksText", () => {
  it("counts weeks at the learner's pace", () => {
    expect(weeksText(80, "1h")).toBe("about 2 weeks at an hour a week");
    expect(weeksText(80, "1h")).toMatch(/2 weeks/);
  });
  it("says under a week when it fits in one", () => {
    expect(weeksText(80, "5h+")).toMatch(/^under a week/);
    expect(weeksText(80, "2-4h")).toMatch(/^under a week/);
    expect(weeksText(60, "1h")).toMatch(/^under a week/);
  });
});

describe("putBody", () => {
  it("omits unanswered fields when skipping", () => {
    const body = putBody({ goal: "job" }, "skipped");
    expect(body).toEqual({ status: "skipped", goal: "job" });
    expect(onboardingPutSchema.safeParse(body).success).toBe(true);
  });
  it("sends a complete answer set with the start choice", () => {
    const body = putBody({ goal: "school", experience: "little", weeklyTime: "2-4h" }, "completed", "first");
    expect(body).toEqual({ status: "completed", goal: "school", experience: "little", weeklyTime: "2-4h", startChoice: "first" });
    expect(onboardingPutSchema.safeParse(body).success).toBe(true);
  });
  it("keeps the free-text goal only for 'other', trimmed and non-empty", () => {
    expect(putBody({ goal: "other", goalOther: "  robots  " }, "skipped")).toEqual({ status: "skipped", goal: "other", goalOther: "robots" });
    expect(putBody({ goal: "other", goalOther: "   " }, "skipped")).toEqual({ status: "skipped", goal: "other" });
    expect(putBody({ goal: "job", goalOther: "stale" }, "skipped")).toEqual({ status: "skipped", goal: "job" });
  });
  it("is empty apart from the status when nothing was answered", () => {
    expect(putBody({}, "skipped")).toEqual({ status: "skipped" });
  });
});

describe("answerLabel", () => {
  it("reads a saved answer as its option label", () => {
    expect(answerLabel("goal", "own-app")).toBe("Build my own app");
    expect(answerLabel("experience", "built-app")).toBe("I've built a website or app");
    expect(answerLabel("weeklyTime", "2-4h")).toBe("2–4 hours");
  });
  it("says Not answered for nulls", () => {
    expect(answerLabel("experience", null)).toBe("Not answered");
  });
  it("shows the free text for goal other, when there is some", () => {
    expect(answerLabel("goal", "other", "ship a game")).toBe("ship a game");
    expect(answerLabel("goal", "other")).toBe("Something else");
  });
});

describe("savesOnSkip", () => {
  it("records a skip only for a first-time interview", () => {
    expect(savesOnSkip({ redo: false, alreadyCompleted: false })).toBe(true);
  });
  it("keeps earlier answers on a redo or after the interview was completed", () => {
    expect(savesOnSkip({ redo: true, alreadyCompleted: false })).toBe(false);
    expect(savesOnSkip({ redo: false, alreadyCompleted: true })).toBe(false);
  });
});
