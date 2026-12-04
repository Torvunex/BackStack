import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { lessonMetaSchema, type LessonMeta } from "@backstack/shared";
import type { Lang } from "./i18n";

const COURSE = "foundation";
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Repo-level `content/` directory: CONTENT_DIR, else the nearest `content/` above the working directory. */
export function defaultContentRoot(): string {
  if (process.env.CONTENT_DIR) return process.env.CONTENT_DIR;
  let dir = process.cwd();
  for (;;) {
    const candidate = path.join(dir, "content");
    if (existsSync(path.join(candidate, COURSE))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error("Could not find a content/foundation directory; set CONTENT_DIR");
    dir = parent;
  }
}

const courseDir = (root: string) => path.join(root, COURSE);
const fileFor = (root: string, slug: string, lang: Lang) => path.join(courseDir(root), slug, `${lang}.mdx`);

async function readIfExists(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

/** Parse en.mdx frontmatter; any problem is reported with the file path. */
function parseMeta(file: string, raw: string, dirSlug: string): { meta: LessonMeta; body: string } {
  const { data, content } = matter(raw);
  const parsed = lessonMetaSchema.safeParse(data);
  if (!parsed.success) {
    const why = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new Error(`Invalid lesson frontmatter in ${file}: ${why}`);
  }
  if (parsed.data.slug !== dirSlug) {
    throw new Error(`Invalid lesson frontmatter in ${file}: slug "${parsed.data.slug}" must match directory "${dirSlug}"`);
  }
  return { meta: parsed.data, body: content };
}

export async function listLessons(root = defaultContentRoot()): Promise<LessonMeta[]> {
  const entries = await readdir(courseDir(root), { withFileTypes: true });
  const lessons: LessonMeta[] = [];
  for (const entry of entries.filter((e) => e.isDirectory())) {
    const file = fileFor(root, entry.name, "en");
    const raw = await readIfExists(file);
    if (raw === null) throw new Error(`Lesson "${entry.name}" is missing its required file ${file}`);
    lessons.push(parseMeta(file, raw, entry.name).meta);
  }
  const seen = new Map<number, string>();
  for (const l of lessons) {
    const other = seen.get(l.order);
    if (other) throw new Error(`Lessons "${other}" and "${l.slug}" share the same order ${l.order}`);
    seen.set(l.order, l.slug);
  }
  return lessons.sort((a, b) => a.order - b.order);
}

export async function getLesson(
  slug: string,
  lang: Lang,
  root = defaultContentRoot(),
): Promise<{ meta: LessonMeta; source: string; usedFallback: boolean } | null> {
  if (!SLUG_RE.test(slug)) return null; // also blocks path traversal
  const enFile = fileFor(root, slug, "en");
  const enRaw = await readIfExists(enFile);
  if (enRaw === null) return null;
  const { meta, body: enBody } = parseMeta(enFile, enRaw, slug);
  if (lang === "bn") {
    const bnRaw = await readIfExists(fileFor(root, slug, "bn"));
    if (bnRaw !== null) return { meta, source: matter(bnRaw).content, usedFallback: false };
    return { meta, source: enBody, usedFallback: true };
  }
  return { meta, source: enBody, usedFallback: false };
}
