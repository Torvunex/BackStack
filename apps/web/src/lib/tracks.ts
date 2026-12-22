import { readdir } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { trackLessonMetaSchema, type TrackLessonMeta } from "@backstack/shared";
import { SLUG_RE, assertUniqueOrder, defaultContentRoot, parseFrontmatter, readIfExists } from "./content";

const tracksDir = (root: string) => path.join(root, "tracks");
const fileFor = (root: string, slug: string) => path.join(tracksDir(root), slug, "en.mdx");
const parseMeta = (file: string, raw: string, dirSlug: string) =>
  parseFrontmatter(trackLessonMetaSchema, file, raw, dirSlug);

async function readTrackLessons(root: string): Promise<TrackLessonMeta[]> {
  const entries = await readdir(tracksDir(root), { withFileTypes: true });
  const lessons: TrackLessonMeta[] = [];
  for (const entry of entries.filter((e) => e.isDirectory())) {
    const file = fileFor(root, entry.name);
    const raw = await readIfExists(file);
    if (raw === null) throw new Error(`Lesson "${entry.name}" is missing its required file ${file}`);
    lessons.push(parseMeta(file, raw, entry.name).meta);
  }
  assertUniqueOrder(lessons);
  return lessons.sort((a, b) => a.order - b.order);
}

/** All track lessons in order; cached per request like `listLessons`. */
export const listTrackLessons = cache((root?: string) => readTrackLessons(root ?? defaultContentRoot()));

/**
 * For the always-rendered layout (search): a broken track lesson file must not take every page
 * down, so log it and return none. The track pages still use listTrackLessons and fail loudly.
 */
export async function listTrackLessonsOrEmpty(root?: string): Promise<TrackLessonMeta[]> {
  try {
    return await listTrackLessons(root);
  } catch (err) {
    console.error("Could not list track lessons for search:", err);
    return [];
  }
}

export async function getTrackLesson(
  slug: string,
  root = defaultContentRoot(),
): Promise<{ meta: TrackLessonMeta; source: string } | null> {
  if (!SLUG_RE.test(slug)) return null; // also blocks path traversal
  const file = fileFor(root, slug);
  const raw = await readIfExists(file);
  if (raw === null) return null;
  const { meta, body } = parseMeta(file, raw, slug);
  return { meta, source: body };
}

/**
 * Check that every `<Code node>` block is followed (blank lines only) by a `<Code python>` block,
 * that no `<Code python>` block stands alone, and that `<Only x>` uses node, python, ts or js
 * (ts and js: Node prose for one version of the code, see remarkJsFlavor).
 * Returns one message per problem, each naming the 1-based line; empty when fine.
 */
export function findCodePairProblems(source: string): string[] {
  const lines = source.split(/\r?\n/);
  const problems: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    const only = /^<Only (\w+)>$/.exec(line);
    if (only) {
      if (!["node", "python", "ts", "js"].includes(only[1]!)) {
        problems.push(`line ${i + 1}: <Only ${only[1]}> must be <Only node>, <Only python>, <Only ts> or <Only js>`);
      }
      i++;
      continue;
    }
    const code = /^<Code (node|python)>$/.exec(line);
    if (!code) {
      i++;
      continue;
    }
    const start = i;
    let end = i + 1;
    while (end < lines.length && lines[end].trim() !== "</Code>") end++;
    if (end >= lines.length) {
      problems.push(`line ${start + 1}: <Code ${code[1]}> is never closed`);
      break;
    }
    if (code[1] === "python") {
      problems.push(`line ${start + 1}: <Code python> must directly follow a <Code node> block`);
      i = end + 1;
      continue;
    }
    let next = end + 1;
    while (next < lines.length && lines[next].trim() === "") next++;
    if (next >= lines.length || lines[next].trim() !== "<Code python>") {
      problems.push(`line ${start + 1}: <Code node> block must be followed by a <Code python> block`);
      i = end + 1;
      continue;
    }
    let pyEnd = next + 1;
    while (pyEnd < lines.length && lines[pyEnd].trim() !== "</Code>") pyEnd++;
    if (pyEnd >= lines.length) {
      problems.push(`line ${next + 1}: <Code python> is never closed`);
      break;
    }
    i = pyEnd + 1;
  }
  return problems;
}
