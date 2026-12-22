import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CopyCodeButton, copyTone, restartReset } from "./CopyCodeButton";

describe("CopyCodeButton", () => {
  it("announces the plain word to screen readers and hides the animated one", () => {
    const html = renderToStaticMarkup(<CopyCodeButton text="npm install" />);
    expect(html).toContain('<span aria-live="polite" class="sr-only">Copy</span>');
    expect(html).toContain('aria-hidden="true" class="inline-grid"');
  });

  it("starts as Copy, in the quiet colour", () => {
    const html = renderToStaticMarkup(<CopyCodeButton text="npm install" />);
    expect(html).toContain("Copy");
    expect(html).toContain("text-muted");
  });
});

describe("copyTone", () => {
  it("turns green when copied and red when the browser refuses", () => {
    expect(copyTone("idle")).toBe("text-muted hover:text-fg");
    expect(copyTone("copied")).toBe("text-ok");
    expect(copyTone("failed")).toBe("text-err");
  });
});

describe("restartReset", () => {
  afterEach(() => vi.useRealTimers());

  it("waits the full time again after a second click, instead of resetting early", () => {
    vi.useFakeTimers();
    const reset = vi.fn();
    let timer = restartReset(undefined, reset, 2000);
    vi.advanceTimersByTime(1500);
    timer = restartReset(timer, reset, 2000); // clicked again
    vi.advanceTimersByTime(1500);
    expect(reset).not.toHaveBeenCalled(); // the first click's timer no longer fires
    vi.advanceTimersByTime(500);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
