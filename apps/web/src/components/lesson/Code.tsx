import type { ReactNode } from "react";

/** One language pane inside <RealCode>. In MDX: <Code node> or <Code python>. */
export function Code({ node, python, children }: { node?: boolean; python?: boolean; children?: ReactNode }) {
  if (!!node === !!python) throw new Error("<Code> needs exactly one of `node` or `python`");
  return <div data-lang={node ? "node" : "python"}>{children}</div>;
}
