import { describe, expect, it } from "vitest";
import { CODE_LANG_KEY, readCodeLang, writeCodeLang } from "./codeLang";

const holding = (value: string | null) => ({ getItem: () => value });
const throwing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("readCodeLang", () => {
  it("gives node without storage", () => {
    expect(readCodeLang(null)).toBe("node");
  });
  it("gives python when python is stored", () => {
    expect(readCodeLang(holding("python"))).toBe("python");
  });
  it("gives node for any other stored value", () => {
    expect(readCodeLang(holding("ruby"))).toBe("node");
    expect(readCodeLang(holding(null))).toBe("node");
  });
  it("gives node when storage throws", () => {
    expect(readCodeLang(throwing)).toBe("node");
  });
});

describe("writeCodeLang", () => {
  it("stores the choice under bs_code_lang", () => {
    const saved: Record<string, string> = {};
    writeCodeLang({ setItem: (k, v) => void (saved[k] = v) }, "python");
    expect(CODE_LANG_KEY).toBe("bs_code_lang");
    expect(saved).toEqual({ bs_code_lang: "python" });
  });
  it("does not throw when storage throws or is missing", () => {
    expect(() => writeCodeLang(throwing, "python")).not.toThrow();
    expect(() => writeCodeLang(null, "node")).not.toThrow();
  });
});
