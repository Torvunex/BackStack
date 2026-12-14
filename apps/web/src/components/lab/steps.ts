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

/** One "What is checked" line, made from the step's data, e.g. `POST /todos {"title":""} → 400 or 422`. */
export function stepLine(lang: Lang, step: Step): string {
  if (step.kind === "sql") return t(lang, "lab.sqlStep");
  const { request, expect } = step;
  const statuses = (Array.isArray(expect.status) ? expect.status : [expect.status]).join(` ${t(lang, "lab.or")} `);
  const auth = request.headers && Object.keys(request.headers).some((h) => h.toLowerCase() === "authorization") ? ` (${t(lang, "lab.withToken")})` : "";
  const body = bodyText(request);
  return `${request.method} ${placeholders(request.path)}${body ? ` ${body}` : ""}${auth} → ${statuses}`;
}

/** "14 Dec 2026", in UTC so the server and the browser print the same text. */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
