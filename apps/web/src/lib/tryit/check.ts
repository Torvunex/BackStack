import type { CookieSpec, JsonSpec, RequestSpec, RouteSpec } from "./schema";

export type Feedback =
  | { ok: true; key: string; why?: string }
  | { ok: false; key: string; params?: Record<string, string | number>; hint?: string; hintKey?: string };

export type TextSpec = RequestSpec | RouteSpec | JsonSpec | CookieSpec;

/** Phone keyboards insert curly quotes; treat them as straight ones. */
export function normalizeQuotes(s: string): string {
  return s.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'");
}

export function taskCount(spec: TextSpec): number {
  return spec.kind === "route" ? spec.tasks.length : 1;
}

export function taskText(spec: TextSpec, i: number): string {
  return spec.kind === "route" ? spec.tasks[i].task : spec.task;
}

export function startText(spec: TextSpec, _i: number): string {
  return spec.kind === "json" ? spec.start : "";
}

export function modelAnswer(spec: TextSpec, i: number): string {
  switch (spec.kind) {
    case "request":
      return [`${spec.method} ${spec.path} HTTP/1.1`, ...spec.headers.map((h) => `${h.name}: ${h.contains}`)].join("\n");
    case "route": {
      const t = spec.tasks[i];
      return `${t.methods[0]} ${t.path}`;
    }
    case "json":
      return JSON.stringify(spec.expect, null, 2);
    case "cookie":
      return `Set-Cookie: ${spec.name}=${spec.value}; HttpOnly; Secure; SameSite=${spec.sameSite[0]}`;
  }
}

export function checkText(spec: TextSpec, i: number, input: string): Feedback {
  if (input.trim() === "") return { ok: false, key: "try.empty" };
  switch (spec.kind) {
    case "request":
      return checkRequest(spec, input);
    case "route":
      return checkRoute(spec, i, input);
    case "json":
      return checkJson(spec, input);
    case "cookie":
      return checkCookie(spec, input);
  }
}

function lines(input: string): string[] {
  return normalizeQuotes(input)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "");
}

function checkRequest(spec: RequestSpec, input: string): Feedback {
  const [first = "", ...rest] = lines(input);
  const [method = "", path = ""] = first.split(/\s+/);
  if (method.toLowerCase() !== spec.method.toLowerCase()) {
    return { ok: false, key: "try.request.method", hint: spec.methodHint };
  }
  if (normalizePath(path) !== normalizePath(spec.path)) {
    return { ok: false, key: "try.request.path", hint: spec.pathHint };
  }
  const headers = rest.map((l) => {
    const at = l.indexOf(":");
    return at === -1 ? { name: "", value: "" } : { name: l.slice(0, at).trim().toLowerCase(), value: l.slice(at + 1).trim().toLowerCase() };
  });
  for (const h of spec.headers) {
    const want = h.name.toLowerCase();
    const needle = h.contains.toLowerCase();
    if (!headers.some((x) => x.name === want && x.value.includes(needle))) {
      return { ok: false, key: "try.request.header", hint: h.hint };
    }
  }
  return { ok: true, key: "try.request.ok" };
}

/** Reduces a path, full URL or scheme-less host path to a comparable path: no host, query, fragment or trailing slash. */
function normalizePath(target: string): string {
  let path = target;
  if (/^https?:\/\//i.test(target)) {
    try {
      path = new URL(target).pathname;
    } catch {
      // use as typed
    }
  } else if (target !== "" && !target.startsWith("/")) {
    const slash = target.indexOf("/");
    const first = slash === -1 ? target : target.slice(0, slash);
    const isHost = /[.:]/.test(first) || first.toLowerCase() === "localhost";
    path = isHost ? (slash === -1 ? "/" : target.slice(slash)) : `/${target}`;
  }
  path = path.replace(/[?#].*$/, "");
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

function checkRoute(spec: RouteSpec, i: number, input: string): Feedback {
  const task = spec.tasks[i];
  const [first = ""] = lines(input);
  const [method = "", target = ""] = first.split(/\s+/);
  const methodOk = task.methods.some((m) => m.toLowerCase() === method.toLowerCase());
  if (!methodOk || normalizePath(target) !== normalizePath(task.path)) {
    return { ok: false, key: "try.route.wrong", hint: task.hint };
  }
  return { ok: true, key: "try.right", why: task.why };
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, k) => deepEqual(x, b[k]));
  }
  const ao = a as Record<string, unknown>;
  const bo = b as Record<string, unknown>;
  const keys = Object.keys(ao);
  return keys.length === Object.keys(bo).length && keys.every((k) => Object.hasOwn(bo, k) && deepEqual(ao[k], bo[k]));
}

function jsonHintKey(input: string): string {
  if (/[“”‘’]/.test(input)) return "try.json.hint.curlyQuotes";
  if (/(^|[{,])\s*[A-Za-z_$][\w$]*\s*:/m.test(input)) return "try.json.hint.quoteNames";
  if (input.includes("'")) return "try.json.hint.singleQuotes";
  if (/,\s*[}\]]/.test(input)) return "try.json.hint.trailingComma";
  return "try.json.hint.generic";
}

function checkJson(spec: JsonSpec, rawInput: string): Feedback {
  const input = rawInput.replace(/ /g, " ").replace(/^﻿/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return { ok: false, key: "try.json.invalid", hintKey: jsonHintKey(input) };
  }
  return deepEqual(parsed, spec.expect) ? { ok: true, key: "try.json.ok" } : { ok: false, key: "try.json.changed" };
}

function checkCookie(spec: CookieSpec, input: string): Feedback {
  const text = normalizeQuotes(input).trim().replace(/^set-cookie:/i, "");
  const [head = "", ...attrs] = text.split(";").map((p) => p.trim());
  const eq = head.indexOf("=");
  const name = eq === -1 ? head : head.slice(0, eq).trim();
  const value = eq === -1 ? "" : head.slice(eq + 1).trim();
  if (name !== spec.name || value === "") {
    return { ok: false, key: "try.cookie.name", params: { name: spec.name } };
  }
  const found = new Map<string, string>();
  for (const a of attrs) {
    const at = a.indexOf("=");
    const k = (at === -1 ? a : a.slice(0, at)).trim().toLowerCase();
    if (!found.has(k)) found.set(k, at === -1 ? "" : a.slice(at + 1).trim());
  }
  const wrong = (hintKey: string): Feedback => ({ ok: false, key: "try.wrong", hintKey });
  if (!found.has("httponly")) return wrong("try.cookie.hint.httpOnly");
  if (!found.has("secure")) return wrong("try.cookie.hint.secure");
  if (!found.has("samesite")) return wrong("try.cookie.hint.sameSite");
  const raw = found.get("samesite")!;
  if (/^".*"$/.test(raw)) return wrong("try.cookie.hint.quotes");
  const sameSite = raw.toLowerCase();
  if (!spec.sameSite.some((s) => s.toLowerCase() === sameSite)) return wrong("try.cookie.hint.sameSiteValue");
  return { ok: true, key: "try.cookie.ok" };
}
