import type { Step } from "@backstack/challenges";
import { t, type Lang } from "@/lib/i18n";

const MAX_BODY = 40;

/** `{{rand}}` and friends are filled in by the checker; show them as <rand>. */
const placeholders = (s: string) => s.replace(/\{\{(\w+)\}\}/g, "<$1>");

function bodyText(request: Extract<Step, { kind: "http" }>["request"]): string {
  const raw = request.rawBody ?? (request.body === undefined ? "" : JSON.stringify(request.body));
  const text = placeholders(raw);
  return text.length > MAX_BODY ? `${text.slice(0, MAX_BODY)}…` : text;
}

const MAX_VALUE = 40;

/** A value as short JSON, with placeholders named. */
function valueText(v: unknown): string {
  const text = placeholders(JSON.stringify(v) ?? "");
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}

type BodyCheck = NonNullable<Extract<Step, { kind: "http" }>["expect"]["body"]>[number];

/** A body path in words: "" is the body, "items" is "items", "1.text" is "text" of item 2. */
function pathText(lang: Lang, path: string): string {
  if (path === "") return t(lang, "lab.theBody");
  const segments = path.split(".");
  const at = segments.findLastIndex((s) => /^\d+$/.test(s));
  if (at < 0) return `"${path}"`;
  const parent = segments.slice(0, at).join(".");
  const field = segments.slice(at + 1).join(".");
  const n = Number(segments[at]) + 1;
  const item = parent ? t(lang, "lab.pathItemIn", { n, path: `"${parent}"` }) : t(lang, "lab.pathItem", { n });
  return field ? t(lang, "lab.pathOf", { field: `"${field}"`, item }) : item;
}

/** One body expectation in plain words, e.g. `"done" is true` or `"id" is a number`. */
function checkText(lang: Lang, check: BodyCheck): string {
  const path = pathText(lang, check.path);
  if ("pluck" in check) {
    const field = `"${check.pluck}"`;
    const key = check.path === "" ? "lab.bodyEach" : "lab.bodyEachIn";
    return t(lang, key, { field, path, value: valueText(check.equals) });
  }
  if ("type" in check) return t(lang, "lab.bodyIs", { path, value: t(lang, `lab.kind.${check.type}`) });
  if ("length" in check) return t(lang, check.length === 1 ? "lab.bodyItem" : "lab.bodyItems", { path, n: check.length });
  return t(lang, "lab.bodyIs", { path, value: valueText(check.equals) });
}

/** One "What is checked" line, made from the step's data, e.g. `POST /todos {"title":""} → 400 or 422`, then what the body must hold. */
export function stepLine(lang: Lang, step: Step): string {
  if (step.kind === "sql") return step.name;
  const { request, expect } = step;
  const statuses = (Array.isArray(expect.status) ? expect.status : [expect.status]).join(` ${t(lang, "lab.or")} `);
  const auth = request.headers && Object.keys(request.headers).some((h) => h.toLowerCase() === "authorization") ? ` (${t(lang, "lab.withToken")})` : "";
  const body = bodyText(request);
  const wanted = [...(expect.emptyBody ? [t(lang, "lab.emptyBody")] : []), ...(expect.body ?? []).map((c) => checkText(lang, c))];
  const tail = wanted.length > 0 ? `, ${wanted.join(", ")}` : "";
  return `${request.method} ${placeholders(request.path)}${body ? ` ${body}` : ""}${auth} → ${statuses}${tail}`;
}

/** "14 Dec 2026", in UTC so the server and the browser print the same text. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
