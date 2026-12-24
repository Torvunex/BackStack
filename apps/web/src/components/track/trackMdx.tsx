import { isValidElement, type ComponentProps, type ReactNode } from "react";
import type { Track } from "@backstack/shared";
import { CodeBlock } from "@/components/lesson/CodeBlock";
import { FlavorSwitch } from "./FlavorSwitch";

type Flags = { node?: boolean; python?: boolean; go?: boolean; ts?: boolean; js?: boolean; children?: ReactNode };

/** The track to show, or null when the learner has none or the API could not say (the page then asks). */
export function trackForPage(t: Track | null | "unavailable"): Track | null {
  return t === "unavailable" ? null : t;
}

/** One version's pane of a Node lesson; FlavorRoot's CSS hides the other. */
const Flavor = ({ ts, children }: Flags) => <div data-flavor={ts ? "ts" : "js"}>{children}</div>;
const FlavorText = ({ ts, children }: Flags) => <span data-flavor={ts ? "ts" : "js"}>{children}</span>;

/**
 * MDX components for a track lesson: `<Code node>` / `<Code python>` / `<Code go>` wrap code and
 * `<Only node>` / `<Only python>` / `<Only go>` wrap prose. Each shows its children only on the matching track; there is no switch.
 * `<Only ts>` / `<Only js>` are Node-only prose for one version of the code, switched by FlavorRoot;
 * remarkJsFlavor adds the `<Flavor>` / `<FlavorText>` panes for code.
 */
export function trackComponents(track: Track, lang: "en" = "en") {
  const Pick = ({ node, python, go, ts, js, children }: Flags) => {
    if (ts || js) return track === "node" ? <Flavor ts={ts}>{children}</Flavor> : null;
    return { node, python, go }[track] ? <>{children}</> : null;
  };
  // remarkJsFlavor marks blocks with two versions; MDX puts the mark on the inner <code>.
  const pre = (props: ComponentProps<"pre">) => {
    const flavored = isValidElement<Record<string, unknown>>(props.children) && props.children.props["data-flavored"] !== undefined;
    return <CodeBlock {...props} switcher={flavored ? <FlavorSwitch lang={lang} /> : undefined} />;
  };
  return { Code: Pick, Only: Pick, Flavor, FlavorText, pre };
}
