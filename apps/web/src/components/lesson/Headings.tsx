import type { ComponentProps } from "react";
import { headingIds, textOf } from "@/lib/lessonHeadings";

/** h2 and h3 with ids matching `headingsFromSource`. Make one set per rendered lesson. */
export function headingComponents() {
  const idFor = headingIds();
  const H2 = (props: ComponentProps<"h2">) => <h2 id={idFor(textOf(props.children))} {...props} />;
  const H3 = (props: ComponentProps<"h3">) => <h3 id={idFor(textOf(props.children))} {...props} />;
  return { h2: H2, h3: H3 };
}
