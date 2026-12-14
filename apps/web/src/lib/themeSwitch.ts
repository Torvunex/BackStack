// Switches between light and dark with a circle that grows out of the button you clicked.
// Uses the browser's View Transitions API: it takes a picture of the page, switches the
// theme, then reveals the new page inside a growing circle. Browsers without it, and
// people who ask for reduced motion, get an instant switch instead.

export interface Point {
  x: number;
  y: number;
}

const DURATION = 550; // milliseconds
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"; // the site's drawer curve (--ease-drawer)

/** How big the circle must get to cover the whole window from `origin`. */
export function revealRadius(origin: Point, width: number, height: number): number {
  return Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y));
}

/** Where the circle starts: the pointer, or the button's centre when a keyboard pressed it (which reports 0,0). */
export function revealOrigin(e: { clientX: number; clientY: number; currentTarget: EventTarget | null }): Point {
  if (e.clientX !== 0 || e.clientY !== 0) return { x: e.clientX, y: e.clientY };
  const box = (e.currentTarget as Element | null)?.getBoundingClientRect();
  return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 };
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

/**
 * Show `next` theme. Resolves when the animation is over, so callers can save the choice
 * and refresh the page afterwards without cutting the circle short.
 */
export async function switchTheme(next: "light" | "dark", origin: Point): Promise<void> {
  const root = document.documentElement;
  const doc = document as ViewTransitionDoc;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    root.dataset.theme = next;
    return;
  }

  // Marks this transition as a theme switch, so the CSS in globals.css turns off the
  // default crossfade only now and page navigations keep theirs.
  root.dataset.themeSwitching = "";
  try {
    const transition = doc.startViewTransition(() => {
      root.dataset.theme = next;
    });
    await transition.ready;
    const r = revealRadius(origin, window.innerWidth, window.innerHeight);
    root.animate(
      { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${r}px at ${origin.x}px ${origin.y}px)`] },
      { duration: DURATION, easing: EASE, pseudoElement: "::view-transition-new(root)" },
    );
    await transition.finished;
  } catch {
    // The transition was skipped (another one started); make sure the theme still changed.
    root.dataset.theme = next;
  } finally {
    delete root.dataset.themeSwitching;
  }
}
