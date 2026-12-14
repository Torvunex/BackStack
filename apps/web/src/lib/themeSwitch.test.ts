import { afterEach, describe, expect, it, vi } from "vitest";
import { revealOrigin, revealRadius, switchTheme } from "./themeSwitch";

// Tests run in Node, so the page is a small stand-in: a root element with a dataset.
function fakePage({ reduce = false, transitions = false } = {}) {
  const root = { dataset: {} as Record<string, string>, animate: vi.fn() };
  const doc: Record<string, unknown> = { documentElement: root };
  let switchingDuringUpdate: string | undefined;
  if (transitions) {
    doc.startViewTransition = vi.fn((update: () => void) => {
      switchingDuringUpdate = root.dataset.themeSwitching;
      update();
      return { ready: Promise.resolve(), finished: Promise.resolve() };
    });
  }
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", {
    innerWidth: 300,
    innerHeight: 400,
    matchMedia: (q: string) => ({ matches: reduce && q.includes("reduce") }),
  });
  return { root, doc, switchingDuringUpdate: () => switchingDuringUpdate };
}

afterEach(() => vi.unstubAllGlobals());

describe("revealRadius", () => {
  it("reaches the farthest corner from the click", () => {
    expect(revealRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
    expect(revealRadius({ x: 300, y: 400 }, 300, 400)).toBe(500);
    expect(revealRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
  });
});

describe("revealOrigin", () => {
  const button = { getBoundingClientRect: () => ({ left: 100, top: 20, width: 32, height: 32 }) } as unknown as Element;
  it("uses the pointer when there is one", () => {
    expect(revealOrigin({ clientX: 40, clientY: 60, currentTarget: button })).toEqual({ x: 40, y: 60 });
  });
  it("uses the button's centre for a keyboard press, which reports 0,0", () => {
    expect(revealOrigin({ clientX: 0, clientY: 0, currentTarget: button })).toEqual({ x: 116, y: 36 });
  });
});

describe("switchTheme", () => {
  it("without view transitions: switches at once", async () => {
    const page = fakePage();
    await switchTheme("light", { x: 1, y: 1 });
    expect(page.root.dataset.theme).toBe("light");
    expect(page.root.animate).not.toHaveBeenCalled();
  });

  it("with reduced motion: switches at once and never starts a transition", async () => {
    const page = fakePage({ reduce: true, transitions: true });
    await switchTheme("dark", { x: 1, y: 1 });
    expect(page.root.dataset.theme).toBe("dark");
    expect(page.doc.startViewTransition).not.toHaveBeenCalled();
  });

  it("with view transitions: switches inside the transition and grows a circle from the click", async () => {
    const page = fakePage({ transitions: true });
    await switchTheme("light", { x: 10, y: 20 });
    expect(page.root.dataset.theme).toBe("light");
    expect(page.switchingDuringUpdate()).toBe(""); // marked as a theme switch while it ran
    expect(page.root.dataset.themeSwitching).toBeUndefined(); // and unmarked afterwards
    const [frames, options] = page.root.animate.mock.calls[0];
    expect(frames.clipPath).toEqual(["circle(0px at 10px 20px)", `circle(${Math.hypot(290, 380)}px at 10px 20px)`]);
    expect(options.pseudoElement).toBe("::view-transition-new(root)");
  });

  it("if the transition is skipped, the theme still changes", async () => {
    const page = fakePage({ transitions: true });
    page.doc.startViewTransition = () => ({ ready: Promise.reject(new Error("skipped")), finished: Promise.resolve() });
    await switchTheme("dark", { x: 1, y: 1 });
    expect(page.root.dataset.theme).toBe("dark");
    expect(page.root.dataset.themeSwitching).toBeUndefined();
  });
});
