import { jsCode, jsInline } from "./jsFlavor";

/* Loose mdast shapes: enough for this walk without another dependency. */
type Attr = { type: "mdxJsxAttribute"; name: string; value: null };
type Node = {
  type: string;
  lang?: string | null;
  value?: string;
  children?: Node[];
  name?: string;
  attributes?: Attr[];
  data?: { hProperties?: Record<string, string> };
};

const flag = (name: "ts" | "js"): Attr => ({ type: "mdxJsxAttribute", name, value: null });

/** `<Flavor ts>` / `<Flavor js>` (blocks) or `<FlavorText …>` (inside a sentence) around one node. */
function pane(kind: "ts" | "js", child: Node, inline: boolean): Node {
  return { type: inline ? "mdxJsxTextElement" : "mdxJsxFlowElement", name: inline ? "FlavorText" : "Flavor", attributes: [flag(kind)], children: [child] };
}

/** Code blocks that differ get a switch in their caption (CodeBlock reads this). */
const switched = (node: Node): Node => ({ ...node, data: { ...node.data, hProperties: { ...node.data?.hProperties, "data-flavored": "" } } });

function replace(node: Node): Node[] | null {
  if (node.type === "code" && typeof node.value === "string") {
    const lang = node.lang ?? "";
    const js = jsCode(lang, node.value.endsWith("\n") ? node.value : `${node.value}\n`);
    const jsValue = js === null ? null : js.replace(/\n$/, "");
    if (jsValue === node.value) return null;
    const out = [pane("ts", lang === "ts" || lang === "typescript" ? switched(node) : node, false)];
    if (jsValue !== null && jsValue !== "") {
      const jsNode: Node = { ...node, lang: lang === "ts" || lang === "typescript" ? "js" : lang, value: jsValue };
      out.push(pane("js", lang === "ts" || lang === "typescript" ? switched(jsNode) : jsNode, false));
    }
    return out;
  }
  if (node.type === "inlineCode" && typeof node.value === "string") {
    const js = jsInline(node.value);
    if (js === node.value) return null;
    // Nothing left in JavaScript (a TypeScript-only install): show it in TypeScript only.
    if (js.trim() === "") return [pane("ts", node, true)];
    return [pane("ts", node, true), pane("js", { ...node, value: js }, true)];
  }
  return null;
}

function walk(parent: Node) {
  if (!parent.children) return;
  const next: Node[] = [];
  for (const child of parent.children) {
    const replaced = replace(child);
    if (replaced) next.push(...replaced);
    else {
      walk(child);
      next.push(child);
    }
  }
  parent.children = next;
}

/**
 * Node track only: every code block, and every bit of code in a sentence, whose JavaScript version
 * differs is shown twice, once per version; CSS on `data-code-flavor` (FlavorRoot) hides one.
 */
export function remarkJsFlavor() {
  return (tree: Node) => walk(tree);
}
