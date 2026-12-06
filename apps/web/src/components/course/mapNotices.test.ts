import { describe, expect, it } from "vitest";
import { mapNotices } from "./mapNotices";
import type { Session } from "@/lib/access";

const user = { id: "u", email: "e", displayName: "d", timezone: "UTC", xp: 0, language: "en", theme: "system", onboarded: true };
const signedIn: Session = { status: "signedIn", user };
const progress = { completed: [], skipped: [], streak: 0 };

describe("mapNotices", () => {
  it("signed out: banner only, skip mode ignored", () => {
    expect(mapNotices({ status: "signedOut" }, null, "skip")).toEqual({ banner: true, progressNote: false, signedInBar: false, skipping: false });
  });
  it("signed in with progress: bar, skip mode allowed", () => {
    expect(mapNotices(signedIn, progress, undefined)).toEqual({ banner: false, progressNote: false, signedInBar: true, skipping: false });
    expect(mapNotices(signedIn, progress, "skip").skipping).toBe(true);
  });
  it("signed in with null progress: note, no skip mode", () => {
    expect(mapNotices(signedIn, null, "skip")).toEqual({ banner: false, progressNote: true, signedInBar: false, skipping: false });
  });
  it("unknown: note, no banner, no skip mode", () => {
    expect(mapNotices({ status: "unknown" }, null, "skip")).toEqual({ banner: false, progressNote: true, signedInBar: false, skipping: false });
  });
});
