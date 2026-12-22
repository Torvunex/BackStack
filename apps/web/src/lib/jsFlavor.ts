import * as nodeModule from "node:module";

// In Node 22.13+ and 24 (this project pins 24); the installed @types/node predates it.
const { stripTypeScriptTypes } = nodeModule as unknown as { stripTypeScriptTypes(code: string): string };

// Node prints a one-time "experimental feature" notice on first use, which Next shows as a page issue.
// Drop that one notice only; every other warning passes through.
const emitWarning = process.emitWarning;
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
  if (String(typeof warning === "string" ? warning : warning.message).includes("stripTypeScriptTypes")) return;
  (emitWarning as (...args: unknown[]) => void).call(process, warning, ...rest);
}) as typeof process.emitWarning;

/**
 * The JavaScript version of the Node track's code. The lessons are written in TypeScript; a learner
 * who picks JavaScript sees each block with its types removed and its commands and file names changed
 * to match (node instead of tsx, .js instead of .ts). Tested against every lesson in jsFlavor.test.ts.
 */

/** Ways to make a fragment parse: as written, inside a function (a lifted `return`), inside an object (members). */
const WRAPS: [string, string][] = [
  ["", ""],
  ["function __f() {\n", "\n}"],
  ["({\n", "\n})"],
];

/** Node's stripper: types become spaces, so every other character keeps its position. Null if it can't parse. */
function strip(code: string): string | null {
  for (const [before, after] of WRAPS) {
    try {
      const out = stripTypeScriptTypes(before + code + after);
      return out.slice(before.length, before.length + code.length);
    } catch {
      // try the next wrap
    }
  }
  return null;
}

const isSpace = (c: string | undefined) => c === " " || c === "\t";

/**
 * Removes the spaces the stripper left where types were, by comparing with the original: a run of
 * removed characters is cut out, with the space before it when what follows can't take one
 * (`x as Todo)` becomes `x)`). Lines that held only types are dropped.
 */
function closeGaps(original: string, stripped: string): string {
  const removed = (i: number) => !isSpace(original[i]) && original[i] !== "\n" && original[i] !== stripped[i];
  let out = "";
  let i = 0;
  while (i < original.length) {
    if (!removed(i)) {
      out += stripped[i];
      i++;
      continue;
    }
    // One run: removed characters, joined across the spaces between them on the same line.
    let end = i;
    let j = i;
    while (j < original.length && original[j] !== "\n") {
      if (removed(j)) end = j + 1;
      else if (!isSpace(original[j])) break;
      j++;
    }
    i = end;
    const next = stripped[i];
    const lineSoFar = out.slice(out.lastIndexOf("\n") + 1);
    if (lineSoFar.trim() !== "" && (next === undefined || next === "\n" || isSpace(next) || ",);]}>.".includes(next))) out = out.replace(/[ \t]+$/, "");
    // `{ a, type B }` leaves `{ a, }`: drop the comma when the list closes right after.
    if (/^[ \t]*}/.test(stripped.slice(i))) out = out.replace(/,[ \t]*$/, "");
  }
  // Drop lines that had code and now hold nothing, then squeeze the blank lines left around them.
  const before = original.split("\n");
  const lines = out.split("\n").filter((line, n) => line.trim() !== "" || before[n]!.trim() === "");
  return lines
    .map((l) => l.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "");
}

/** `.ts` file names become `.js` (not `.d.ts`, not `@types`). */
const renameFiles = (s: string) => s.replace(/(?<![\w@/.-]d)(\b[\w./-]*\w)\.ts\b/g, "$1.js");

/** Relative imports need an extension once Node runs them as ES modules. */
const addImportExtensions = (s: string) =>
  s.replace(/(\bfrom\s+|\bimport\s*\(\s*)(["'])(\.{1,2}\/[^"']+?)\2/g, (m, lead: string, q: string, spec: string) =>
    /\.\w+$/.test(spec) ? m : `${lead}${q}${spec}.js${q}`,
  );

/** tsx commands become node, in a terminal block or quoted in code (a usage message). */
const runWithNode = (s: string) => s.replace(/\bnpx tsx watch\b/g, "node --watch").replace(/\bnpx tsx\b/g, "node");

/** TypeScript to JavaScript. A block that can't be parsed keeps its code and only gets the renames. */
export function tsToJs(code: string): string {
  const stripped = strip(code);
  const js = stripped === null || stripped === code ? code : closeGaps(code, stripped);
  return addImportExtensions(renameFiles(runWithNode(js)));
}

/** Packages only TypeScript needs. */
const TS_ONLY_PACKAGE = /^(tsx|typescript|@types\/\S+)$/;

/** Commands: tsx becomes node, and the TypeScript-only installs go. */
function jsCommands(code: string, block: boolean): string {
  const lines: string[] = [];
  for (const line of code.split("\n")) {
    const install = line.match(/^(\s*npm (?:install|i)\s+(?:-D|--save-dev)\s+)(.*)$/);
    if (install) {
      const kept = install[2]!.split(/\s+/).filter((p) => p && !TS_ONLY_PACKAGE.test(p));
      if (kept.length) lines.push(install[1] + kept.join(" "));
      continue;
    }
    lines.push(line);
    // Node reads `import` in .js files only in an ES module package; tsx didn't need this.
    if (block && /^\s*npm init -y\s*$/.test(line)) lines.push(line.replace(/npm init -y\s*$/, "npm pkg set type=module"));
  }
  return runWithNode(lines.join("\n"))
    .replace(/"--import",\s*"tsx",\s*/g, "")
    .replace(/--import[ =]tsx\s+/g, "");
}

const TS_LANGS = new Set(["ts", "typescript"]);

/**
 * The JavaScript version of one code block of the given fence language. Null means the block has no
 * JavaScript counterpart and is hidden (tsconfig.json). Unchanged text means nothing to switch.
 */
export function jsCode(lang: string, code: string): string | null {
  if (TS_LANGS.has(lang)) return tsToJs(code);
  if (lang === "json" && /"compilerOptions"\s*:/.test(code)) return null;
  return renameFiles(jsCommands(code, true));
}

/** Code inside a sentence: commands and file names. */
export function jsInline(code: string): string {
  return addImportExtensions(renameFiles(jsCommands(code, false)));
}
