import { describe, expect, it } from "vitest";
import en from "../messages/en.json";
import bn from "../messages/bn.json";
import { parseLang, parseTheme, t } from "./i18n";

describe("t", () => {
  it("returns the bn string when present", () => {
    expect(t("bn", "nav.learn")).toBe(bn["nav.learn"]);
  });
  it("falls back to the en string when bn lacks the key", () => {
    expect("home.title" in bn).toBe(false);
    expect(t("bn", "home.title")).toBe(en["home.title"]);
  });
  it("returns the key itself when no language has it", () => {
    expect(t("en", "no.such.key")).toBe("no.such.key");
    expect(t("bn", "no.such.key")).toBe("no.such.key");
  });
});

describe("message catalogs", () => {
  it("bn never defines a key that en lacks", () => {
    expect(Object.keys(bn).filter((k) => !(k in en))).toEqual([]);
  });
});

describe("preference parsing", () => {
  it("accepts known values and defaults the rest", () => {
    expect(parseLang("bn")).toBe("bn");
    expect(parseLang("fr")).toBe("en");
    expect(parseLang(undefined)).toBe("en");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("neon")).toBe("system");
    expect(parseTheme(undefined)).toBe("system");
  });
});
