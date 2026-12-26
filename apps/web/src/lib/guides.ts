import { readdir } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { GUIDE_GROUPS, guideMetaSchema, type GuideMeta, type Track } from "@backstack/shared";
import { SLUG_RE, assertUniqueOrder, defaultContentRoot, parseFrontmatter, readIfExists } from "./content";
import { findCodePairProblems } from "./tracks";

export { guideHref, guideKey } from "./guideLinks";

/** The languages every guide has code for. */
export const GUIDE_LANGS: readonly Track[] = ["node", "python", "go"];

/** The learner's track when guides carry it, else Node. */
export const guideTrack = (t: Track | null | "unavailable"): Track =>
  t !== null && t !== "unavailable" && GUIDE_LANGS.includes(t) ? t : "node";

const guidesDir = (root: string) => path.join(root, "guides");
const fileFor = (root: string, slug: string) => path.join(guidesDir(root), slug, "en.mdx");
const parseMeta = (file: string, raw: string, dirSlug: string) => parseFrontmatter(guideMetaSchema, file, raw, dirSlug);

async function readGuides(root: string): Promise<GuideMeta[]> {
  const entries = await readdir(guidesDir(root), { withFileTypes: true });
  const guides: GuideMeta[] = [];
  for (const entry of entries.filter((e) => e.isDirectory())) {
    const file = fileFor(root, entry.name);
    const raw = await readIfExists(file);
    if (raw === null) throw new Error(`Guide "${entry.name}" is missing its required file ${file}`);
    guides.push(parseMeta(file, raw, entry.name).meta);
  }
  return GUIDE_GROUPS.flatMap((group) => {
    const inGroup = guides.filter((g) => g.group === group);
    assertUniqueOrder(inGroup);
    return inGroup.sort((a, b) => a.order - b.order);
  });
}

/** All guides, by group and then order; cached per request like `listLessons`. */
export const listGuides = cache((root?: string) => readGuides(root ?? defaultContentRoot()));

/** For the always-rendered layout (search): a broken guide must not take every page down. */
export async function listGuidesOrEmpty(root?: string): Promise<GuideMeta[]> {
  try {
    return await listGuides(root);
  } catch (err) {
    console.error("Could not list guides for search:", err);
    return [];
  }
}

export async function getGuide(slug: string, root = defaultContentRoot()): Promise<{ meta: GuideMeta; source: string } | null> {
  if (!SLUG_RE.test(slug)) return null; // also blocks path traversal
  const file = fileFor(root, slug);
  const raw = await readIfExists(file);
  if (raw === null) return null;
  const { meta, body } = parseMeta(file, raw, slug);
  return { meta, source: body };
}

const CONTENT_DIRS: Record<string, string> = { track: "tracks", foundation: "foundation" };

/** Code steps that skip a language, and related lessons that do not exist; empty when fine. */
export async function findGuideProblems(guide: { meta: GuideMeta; source: string }, root = defaultContentRoot()): Promise<string[]> {
  const problems = findCodePairProblems(guide.source, GUIDE_LANGS);
  for (const entry of guide.meta.related) {
    const [kind, slug] = entry.split("/") as [string, string];
    const file = path.join(root, CONTENT_DIRS[kind]!, slug, "en.mdx");
    if ((await readIfExists(file)) === null) problems.push(`related lesson "${entry}" does not exist`);
  }
  return problems;
}
