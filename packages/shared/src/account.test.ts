import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  forgotSchema,
  onboardingPutSchema,
  passwordSchema,
  resetSchema,
  skipsPutSchema,
} from "./account.ts";

describe("onboardingPutSchema", () => {
  const full = { status: "completed", goal: "job", experience: "none", weeklyTime: "1h" };
  it("accepts a complete answer set", () => {
    expect(onboardingPutSchema.safeParse(full).success).toBe(true);
  });
  it("rejects completed without weeklyTime", () => {
    expect(onboardingPutSchema.safeParse({ status: "completed", goal: "job", experience: "none" }).success).toBe(false);
  });
  it("accepts skipped with no answers", () => {
    expect(onboardingPutSchema.safeParse({ status: "skipped" }).success).toBe(true);
  });
  it("rejects goalOther over 200 chars", () => {
    const r = onboardingPutSchema.safeParse({ ...full, goal: "other", goalOther: "x".repeat(201) });
    expect(r.success).toBe(false);
  });
  it("accepts goalOther of 200 chars with goal other", () => {
    const r = onboardingPutSchema.safeParse({ ...full, goal: "other", goalOther: "x".repeat(200) });
    expect(r.success).toBe(true);
  });
  it("rejects goalOther when goal is not other", () => {
    expect(onboardingPutSchema.safeParse({ ...full, goalOther: "hi" }).success).toBe(false);
  });
});

describe("skipsPutSchema", () => {
  it("accepts valid slugs", () => {
    expect(skipsPutSchema.safeParse({ slugs: ["t1-hello", "abc"] }).success).toBe(true);
  });
  it("defaults scope to foundation and accepts track", () => {
    expect(skipsPutSchema.parse({ slugs: [] }).scope).toBe("foundation");
    expect(skipsPutSchema.safeParse({ scope: "track", slugs: [] }).success).toBe(true);
    expect(skipsPutSchema.safeParse({ scope: "other", slugs: [] }).success).toBe(false);
  });
  it("rejects a path-like slug", () => {
    expect(skipsPutSchema.safeParse({ slugs: ["../x"] }).success).toBe(false);
  });
  it("rejects more than 100 slugs", () => {
    expect(skipsPutSchema.safeParse({ slugs: Array.from({ length: 101 }, (_, i) => `s${i}`) }).success).toBe(false);
  });
});

describe("password and email schemas", () => {
  it("passwordSchema bounds are 10..128", () => {
    expect(passwordSchema.safeParse("x".repeat(9)).success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(10)).success).toBe(true);
    expect(passwordSchema.safeParse("x".repeat(128)).success).toBe(true);
    expect(passwordSchema.safeParse("x".repeat(129)).success).toBe(false);
  });
  it("resetSchema needs a 43-char token", () => {
    const password = "x".repeat(10);
    expect(resetSchema.safeParse({ token: "a".repeat(43), password }).success).toBe(true);
    expect(resetSchema.safeParse({ token: "a".repeat(42), password }).success).toBe(false);
    expect(resetSchema.safeParse({ token: "a".repeat(42) + "!", password }).success).toBe(false);
  });
  it("forgotSchema trims and validates email", () => {
    expect(forgotSchema.parse({ email: "  a@b.co " }).email).toBe("a@b.co");
    expect(forgotSchema.safeParse({ email: "nope" }).success).toBe(false);
  });
  it("changePasswordSchema checks both fields", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "", newPassword: "x".repeat(10) }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "old", newPassword: "x".repeat(10) }).success).toBe(true);
  });
});
