import { isValidElement, type ReactNode } from "react";

export interface LessonHeading {
  depth: 2 | 3;
  text: string;
  id: string;
}

/** A heading's anchor id: lowercase words joined by dashes. */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/[\s-]+/g, "-");

/** The plain text of React children (what a rendered heading shows). */
export function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Hands out ids in page order; a repeated heading gets -2, -3. Use one per rendered page. */
export function headingIds(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = slugify(text);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/** Inline markdown reduced to the text it shows: `code`, **bold**, *em*, [link](url). */
const plain = (md: string) =>
  md
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_]/g, "")
    .trim();

/** The lesson's ## and ### headings, in order, skipping anything inside code fences. */
export function headingsFromSource(source: string): LessonHeading[] {
  const idFor = headingIds();
  const out: LessonHeading[] = [];
  let fence: string | null = null;
  for (const line of source.split(/\r?\n/)) {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) {
      if (fence === null) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const h = line.match(/^(##|###)\s+(.+?)\s*#*\s*$/);
    if (!h) continue;
    const text = plain(h[2]);
    out.push({ depth: h[1].length as 2 | 3, text, id: idFor(text) });
  }
  return out;
}
