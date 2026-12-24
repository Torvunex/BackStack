import { readdir } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { TRACKS, trackLessonMetaSchema, type Track, type TrackLessonMeta } from "@backstack/shared";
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

const CODE_OPEN = new RegExp(`^<Code (${TRACKS.join("|")})>$`);
const ONLY_NAMES: readonly string[] = [...TRACKS, "ts", "js"];

/** The one thing wrong with a code step (its languages as written), or null. */
function stepProblem(step: Track[], required: readonly Track[]): string | null {
  if (step.some((lang, n) => n > 0 && TRACKS.indexOf(lang) <= TRACKS.indexOf(step[n - 1]!))) {
    const order = TRACKS.map((t) => `<Code ${t}>`).join(", ");
    return `code blocks are out of order or repeated; the order is ${order}, each at most once`;
  }
  const missing = TRACKS.find((t) => required.includes(t) && !step.includes(t));
  if (!missing) return null;
  const previous = step.filter((t) => TRACKS.indexOf(t) < TRACKS.indexOf(missing)).at(-1);
  return previous
    ? `<Code ${previous}> block must be followed by a <Code ${missing}> block`
    : `<Code ${step[0]}> must directly follow a <Code ${missing}> block`;
}

/**
 * Check every code step, a run of `<Code x>` blocks separated only by blank lines: languages go in
 * the order of TRACKS, each at most once, and every `required` one is there. Also check that
 * `<Only x>` uses a track, ts or js (ts and js: Node prose for one version of the code, see
 * remarkJsFlavor). Returns at most one message per step, each naming the 1-based line; empty when fine.
 */
export function findCodePairProblems(source: string, required: readonly Track[] = ["node", "python"]): string[] {
  const lines = source.split(/\r?\n/);
  const problems: string[] = [];
  let step: Track[] = [];
  let stepLine = 0;
  const endStep = () => {
    const problem = step.length > 0 ? stepProblem(step, required) : null;
    if (problem) problems.push(`line ${stepLine}: ${problem}`);
    step = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line === "") continue;
    const lang = CODE_OPEN.exec(line)?.[1] as Track | undefined;
    if (lang) {
      let end = i + 1;
      while (end < lines.length && lines[end]!.trim() !== "</Code>") end++;
      if (end >= lines.length) {
        // The unfinished step is not judged: its missing blocks may be inside this one.
        problems.push(`line ${i + 1}: <Code ${lang}> is never closed`);
        return problems;
      }
      if (step.length === 0) stepLine = i + 1;
      step.push(lang);
      i = end;
      continue;
    }
    endStep();
    const only = /^<Only (\w+)>$/.exec(line);
    if (only && !ONLY_NAMES.includes(only[1]!)) {
      const names = ONLY_NAMES.map((n) => `<Only ${n}>`).join(", ");
      problems.push(`line ${i + 1}: <Only ${only[1]}> must be one of ${names}`);
    }
  }
  endStep();
  return problems;
}
