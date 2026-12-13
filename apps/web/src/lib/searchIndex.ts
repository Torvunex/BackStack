/** One lesson in the public search file: headings plus bare word lists, never sentences. */
export type SearchDoc = { slug: string; sections: { heading: string; words: string[] }[] };

const TAG = /<\/?[A-Za-z][^<>]*>/g;
const NON_WORD = /[^\p{L}\p{N}]+/u;

const FENCE = /^\s*(```|~~~)/;

/** Drops JSX/HTML tags outside fenced code only, so code like `Promise<User>` or `i < n` keeps its words. */
function stripTags(text: string): string {
  let inFence = false;
  return text
    .split(/\r?\n/)
    .map((line) => {
      if (FENCE.test(line)) {
        inFence = !inFence;
        return line;
      }
      return inFence ? line : line.replace(TAG, " ");
    })
    .join("\n");
}

/** Removes ```tryit fences whole, so exercise answers are never searchable. */
function dropTryIt(text: string): string {
  return text.replace(/^[ \t]*(```|~~~)tryit\b[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*\r?$/gm, "");
}

/**
 * Unique, lowercased, sorted words of 2+ characters. JSX/HTML tags go outside code
 * fences (the text between them stays), and every non-letter, non-digit is a separator,
 * so markdown punctuation and code-fence backticks vanish while words inside code are kept.
 */
export function toWords(text: string): string[] {
  const words = new Set<string>();
  for (const w of stripTags(dropTryIt(text)).toLowerCase().split(NON_WORD)) {
    if (w.length >= 2) words.add(w);
  }
  return [...words].sort();
}

const HEADING = /^##\s+(.*)$/;
/** A heading as the reader sees it: no markdown emphasis or code marks. */
const plainHeading = (raw: string) => raw.replace(TAG, "").replace(/[*_`]/g, "").trim();

function sectionsOf(source: string): SearchDoc["sections"] {
  const parts: { heading: string; lines: string[] }[] = [{ heading: "", lines: [] }];
  let inFence = false;
  for (const line of source.split(/\r?\n/)) {
    if (FENCE.test(line)) inFence = !inFence;
    const m = inFence ? null : HEADING.exec(line);
    if (m) parts.push({ heading: plainHeading(m[1]), lines: [m[1]] });
    else parts[parts.length - 1].lines.push(line);
  }
  return parts
    .map((p) => ({ heading: p.heading, words: toWords(p.lines.join("\n")) }))
    .filter((s) => s.heading !== "" || s.words.length > 0);
}

/** The search file: each lesson's sections as word lists, so lesson text is searchable without being published. */
export function buildSearchIndex(lessons: { meta: { slug: string }; source: string }[]): SearchDoc[] {
  return lessons.map((l) => ({ slug: l.meta.slug, sections: sectionsOf(l.source) }));
}
