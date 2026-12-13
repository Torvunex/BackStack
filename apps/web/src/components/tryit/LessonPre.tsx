import { isValidElement, type ComponentProps } from "react";
import { parseTryIt } from "@/lib/tryit/schema";
import { TryIt } from "./TryIt";

/** The lesson's `pre`: a ```tryit fence becomes the Try it box, every other block is untouched. */
export function LessonPre(props: ComponentProps<"pre">) {
  const child = props.children;
  if (isValidElement<{ className?: string; children?: unknown }>(child)) {
    const { className, children } = child.props;
    if (className?.split(/\s+/).includes("language-tryit") && typeof children === "string") {
      return <TryIt spec={parseTryIt(children)} />;
    }
  }
  return <pre {...props} />;
}
