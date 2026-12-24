import { describe, expect, it, vi } from "vitest";
import { guardPointerDown } from "./ripple";

const event = (isTrusted: boolean) => ({ nativeEvent: { isTrusted }, preventDefault: vi.fn() });

describe("guardPointerDown", () => {
  it("cancels the fake pointerdown Motion sends on Enter, so a menu trigger doesn't toggle twice", () => {
    const next = vi.fn();
    const e = event(false);
    guardPointerDown(next)(e as never);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(e); // Radix still sees it, and skips it because it's cancelled.
  });

  it("leaves a real pointerdown alone", () => {
    const next = vi.fn();
    const e = event(true);
    guardPointerDown(next)(e as never);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(e);
  });
});
