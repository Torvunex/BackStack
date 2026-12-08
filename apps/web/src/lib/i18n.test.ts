import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import { parseTheme, t } from "./i18n";

describe("t", () => {
  it("returns the English string", () => {
    expect(t("en", "nav.learn")).toBe(en["nav.learn"]);
  });
  it("returns the key itself when it is unknown", () => {
    expect(t("en", "no.such.key")).toBe("no.such.key");
  });
  it("fills in parameters", () => {
    expect(t("en", "learn.minutes", { n: 5 })).toContain("5");
  });
});

describe("preference parsing", () => {
  it("accepts known themes and defaults the rest", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("neon")).toBe("system");
    expect(parseTheme(undefined)).toBe("system");
  });
});
