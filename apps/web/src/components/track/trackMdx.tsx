import type { ReactNode } from "react";
import type { Track } from "@backstack/shared";
import { CodeBlock } from "@/components/lesson/CodeBlock";

type Flags = { node?: boolean; python?: boolean; children?: ReactNode };

/** The track to show, or null when the learner has none or the API could not say (the page then asks). */
export function trackForPage(t: Track | null | "unavailable"): Track | null {
  return t === "unavailable" ? null : t;
}

/**
 * MDX components for a track lesson: `<Code node>` / `<Code python>` wrap code and `<Only node>` /
 * `<Only python>` wrap prose. Each shows its children only on the matching track; there is no switch.
 */
export function trackComponents(track: Track) {
  const Pick = ({ node, python, children }: Flags) =>
    (track === "node" ? node : python) ? <>{children}</> : null;
  return { Code: Pick, Only: Pick, pre: CodeBlock };
}
