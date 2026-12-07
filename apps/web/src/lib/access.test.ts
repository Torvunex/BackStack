import { describe, expect, it } from "vitest";
import { authLinks, isFree, lessonLink, loginHref, lessonGate, welcomeRedirect, type Session } from "./access";
import { safeNext, type ApiUser } from "./api";

const user = (onboarded: boolean): ApiUser => ({
  id: "u1", email: "a@b.c", displayName: "A", timezone: "UTC", language: "en", theme: "light", onboarded,
});
const signedIn = (onboarded = true): Session => ({ status: "signedIn", user: user(onboarded) });
const signedOut: Session = { status: "signedOut" };
const unknown: Session = { status: "unknown" };

describe("lessonGate", () => {
  it("always allows free lessons, even when signed out or unknown", () => {
    expect(isFree("00-welcome")).toBe(true);
    expect(lessonGate(signedOut, "00-welcome")).toBe("allow");
    expect(lessonGate(unknown, "00-welcome")).toBe("allow");
  });
  it("allows signed-in users on locked lessons", () => {
    expect(lessonGate(signedIn(), "01-x")).toBe("allow");
  });
  it("shows waking when the session is unknown", () => {
    expect(lessonGate(unknown, "01-x")).toBe("waking");
  });
  it("sends signed-out users to login", () => {
    expect(lessonGate(signedOut, "01-x")).toBe("login");
  });
});

describe("loginHref", () => {
  it("encodes next", () => {
    expect(loginHref("/learn/01-x?y=1")).toBe("/login?next=%2Flearn%2F01-x%3Fy%3D1");
  });
});

describe("authLinks", () => {
  it("carries the current page as next", () => {
    expect(authLinks("/learn/01-x")).toEqual({
      register: "/register?next=%2Flearn%2F01-x",
      login: "/login?next=%2Flearn%2F01-x",
    });
  });
  it("adds no next on home or the auth pages themselves", () => {
    for (const path of ["/", "/login", "/register", "/forgot-password", "/reset-password", null]) {
      expect(authLinks(path)).toEqual({ register: "/register", login: "/login" });
    }
  });
});

describe("welcomeRedirect", () => {
  it("is null for onboarded, signed-out and unknown sessions", () => {
    expect(welcomeRedirect(signedIn(true), "/learn/01-x")).toBeNull();
    expect(welcomeRedirect(signedOut, "/learn/01-x")).toBeNull();
    expect(welcomeRedirect(unknown, "/learn/01-x")).toBeNull();
  });
  it("redirects signed-in, not-onboarded users to /welcome with a safe next", () => {
    expect(welcomeRedirect(signedIn(false), "/learn/01-x")).toBe("/welcome?next=%2Flearn%2F01-x");
    expect(welcomeRedirect(signedIn(false), "//evil.com")).toBe("/welcome?next=%2Flearn");
  });
  it("does not redirect when an older API omits onboarded", () => {
    const { onboarded: _omit, ...legacy } = user(true);
    const session = { status: "signedIn", user: legacy } as unknown as Session;
    expect(welcomeRedirect(session, "/learn/01-x")).toBeNull();
  });
});

describe("safeNext", () => {
  it("rejects off-site and malformed targets", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "learn", "", null, undefined]) {
      expect(safeNext(bad)).toBe("/learn");
    }
  });
  it("rejects control characters and backslashes that browsers strip or rewrite", () => {
    for (const bad of ["/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/x\\y", "/\u0000/evil.com", "/\u007F/evil.com"]) {
      expect(safeNext(bad)).toBe("/learn");
    }
  });
  it("rejects dot segments that normalise to a protocol-relative //host", () => {
    for (const bad of [
      "/.//evil.com", "/..//evil.com", "/a/..//evil.com", "/a/../..//evil.com",
      "/././/evil.com", "/%2e//evil.com", "/%2E%2E//evil.com",
    ]) {
      expect(safeNext(bad), bad).toBe("/learn");
    }
  });
  it("keeps legit paths with query and hash", () => {
    expect(safeNext("/learn/02-x?y=1#h")).toBe("/learn/02-x?y=1#h");
    expect(safeNext("/welcome?next=%2Flearn%2F01-x")).toBe("/welcome?next=%2Flearn%2F01-x");
  });
  it("keeps same-site paths", () => {
    expect(safeNext("/learn/02-x?y=1")).toBe("/learn/02-x?y=1");
  });
});

describe("lessonLink", () => {
  it("lessonLink sends signed-out visitors to sign-in for locked lessons only", () => {
    expect(lessonLink("00-welcome", true)).toBe("/learn/00-welcome");
    expect(lessonLink("06-json", true)).toBe("/login?next=%2Flearn%2F06-json");
    expect(lessonLink("06-json", false)).toBe("/learn/06-json");
  });
});
