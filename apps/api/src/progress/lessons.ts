import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const COURSE = "foundation";

/** Repo-level `content/` directory: CONTENT_DIR, else the nearest `content/` above `start`. */
export function findContentRoot(start = process.cwd()): string {
  if (process.env.CONTENT_DIR) return process.env.CONTENT_DIR;
  let dir = start;
  for (;;) {
    const candidate = path.join(dir, "content");
    if (existsSync(path.join(candidate, COURSE))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error("Could not find a content/foundation directory; set CONTENT_DIR");
    dir = parent;
  }
}

/** Slugs of the real lessons: folders in content/foundation that have an English lesson file. */
export function loadLessonSlugs(root = findContentRoot()): Set<string> {
  const courseDir = path.join(root, COURSE);
  const slugs = readdirSync(courseDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(path.join(courseDir, d.name, "en.mdx")))
    .map((d) => d.name);
  if (slugs.length === 0) throw new Error(`No lessons found in ${courseDir}`);
  return new Set(slugs);
}
