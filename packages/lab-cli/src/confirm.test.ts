import { describe, expect, it } from "vitest";
import { isYes } from "./confirm.ts";

describe("isYes", () => {
  it("counts y, yes and (when allowed) a typed empty line", () => {
    expect(isYes("y")).toBe(true);
    expect(isYes(" YES ")).toBe(true);
    expect(isYes("", true)).toBe(true);
    expect(isYes("", false)).toBe(false);
    expect(isYes("n", true)).toBe(false);
  });
  it("never counts end of input as yes", () => {
    expect(isYes(null, true)).toBe(false);
  });
});
