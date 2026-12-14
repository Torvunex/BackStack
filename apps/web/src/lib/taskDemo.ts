import type { Challenge, Step } from "@backstack/challenges";

/** For each challenge, the one check its card on the home page plays. Falls back to the first HTTP step. */
export const SHOWCASE: Record<string, string> = {
  "01-health-check": "GET /health answers 200 with ok",
  "02-echo-json": "POST /echo sends the body back",
  "03-validate-input": "An empty title is refused with an error message",
  "04-todo-crud": "The same title in other letters answers 409",
  "05-persist-notes": "POST /notes answers 201 with the new note",
  "06-protected-notes": "A wrong password answers 401",
  "07-admin-and-paging": "GET /notes?limit=2 answers the first page",
};

const WORDS: Record<number, string> = {
  200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized",
  403: "Forbidden", 404: "Not Found", 409: "Conflict", 422: "Unprocessable",
};

export interface TaskDemo {
  /** e.g. `POST /todos {"title":""}` */
  request: string;
  /** e.g. `200 OK`, or `400 or 422` when either is accepted. */
  status: string;
  tone: "ok" | "warn" | "muted";
  /** What the checker looks for in the reply, one line each, e.g. `"error": <string>`. */
  body: string[];
}

type HttpStep = Extract<Step, { kind: "http" }>;
const MAX = 60;

/** Cuts a line to MAX characters, ending with an ellipsis. */
const shorten = (s: string) => (s.length > MAX ? `${s.slice(0, MAX - 1)}…` : s);
/** Placeholders like {{id}} become :id, and {{rand}} becomes a short fixed word. */
const fill = (s: string) => s.replace(/\{\{rand\}\}/g, "x7k").replace(/\{\{(\w+)\}\}/g, ":$1");

/** One request and its expected reply from a challenge, for the "Every lesson, runnable" cards. */
export function taskDemo(challenge: Challenge): TaskDemo {
  const http = challenge.steps.filter((s): s is HttpStep => s.kind === "http");
  const step = http.find((s) => s.name === SHOWCASE[challenge.slug]) ?? http[0];
  const { request, expect } = step;

  let line = `${request.method} ${fill(request.path)}`;
  const body = request.rawBody ?? (request.body === undefined ? undefined : JSON.stringify(request.body));
  if (body !== undefined) line += ` ${fill(body)}`;
  line = shorten(line);

  const codes = Array.isArray(expect.status) ? expect.status : [expect.status];
  const status = codes.length === 1 ? `${codes[0]}${WORDS[codes[0]] ? ` ${WORDS[codes[0]]}` : ""}` : codes.join(" or ");
  const tone = codes[0] < 300 ? "ok" : codes[0] === 404 ? "muted" : "warn";

  const checks = (expect.body ?? []).flatMap((c) => {
    const key = c.path === "" ? "(body)" : `"${c.path}"`;
    if ("pluck" in c) return [];
    if ("equals" in c) return [`${key}: ${JSON.stringify(c.equals)}`];
    if ("type" in c) return [`${key}: <${c.type}>`];
    return [`${key}: ${c.length} items`];
  });
  return { request: line, status, tone, body: checks.map((c) => shorten(fill(c))) };
}
