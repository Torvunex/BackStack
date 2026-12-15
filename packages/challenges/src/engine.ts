import type { BodyCheck, Challenge, Step } from "./schema.ts";
import { fillString, fillValue, newRandomToken, type Vars } from "./template.ts";

export type Transport = {
  http(req: {
    method: string;
    path: string;
    headers: Record<string, string>;
    body?: string;
  }): Promise<{ status: number; headers: Record<string, string>; text: string }>;
  sql?(q: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
};

export type RunResult = {
  checks: { name: string; ok: boolean; message: string; serverFault?: boolean }[];
  passed: boolean;
};

export type CheckResult = RunResult["checks"][number];

/** serverFault: the server answered 5xx or dropped the connection, so its own output may explain why. */
type Outcome = { ok: boolean; message: string; serverFault?: boolean };

const SKIPPED = "skipped: an earlier check failed";

export function describeRequest(method: string, path: string): string {
  return `${method.toUpperCase()} ${path}`;
}

const show = (v: unknown): string => {
  if (v === undefined) return "nothing";
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 80)}...` : s;
};

function getAt(value: unknown, path: string): unknown {
  if (path === "") return value;
  let cur: unknown = value;
  for (const key of path.split(".")) {
    if (Array.isArray(cur)) cur = /^\d+$/.test(key) ? cur[Number(key)] : undefined;
    else if (cur && typeof cur === "object") cur = (cur as Record<string, unknown>)[key];
    else return undefined;
  }
  return cur;
}

/** Cuts text to one short line for a message. */
function snippet(text: string, max: number): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max)}...` : one;
}

const kindOf = (v: unknown): string =>
  v === null ? "null" : Array.isArray(v) ? "array" : typeof v;

/** Deep equal where objects are compared as a subset: extra keys in `actual` are fine. */
function matches(expected: unknown, actual: unknown): boolean {
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length && expected.every((e, i) => matches(e, actual[i]));
  }
  if (expected && typeof expected === "object") {
    if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
    return Object.entries(expected).every(([k, e]) => matches(e, (actual as Record<string, unknown>)[k]));
  }
  return expected === actual;
}

function checkBody(label: string, check: BodyCheck, body: unknown): string | null {
  const where = check.path === "" ? "the body" : `"${check.path}"`;
  const actual = getAt(body, check.path);
  if ("pluck" in check) {
    if (!Array.isArray(actual)) return `${label}: ${where} should be a list, got ${show(actual)}`;
    const plucked = actual.map((item) => getAt(item, check.pluck));
    return matches(check.equals, plucked)
      ? null
      : `${label}: "${check.pluck}" of each item in ${where} should be ${show(check.equals)}, got ${show(plucked)}`;
  }
  if ("type" in check) {
    return kindOf(actual) === check.type
      ? null
      : `${label}: ${where} should be ${check.type === "array" ? "an array" : `a ${check.type}`}, got ${show(actual)}`;
  }
  if ("length" in check) {
    const len = Array.isArray(actual) || typeof actual === "string" ? actual.length : undefined;
    return len === check.length
      ? null
      : `${label}: ${where} should have length ${check.length}, got ${len === undefined ? show(actual) : len}`;
  }
  return matches(check.equals, actual) ? null : `${label}: ${where} should be ${show(check.equals)}, got ${show(actual)}`;
}

function lowerHeaders(h: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
}

async function runHttp(step: Extract<Step, { kind: "http" }>, t: Transport, vars: Vars): Promise<Outcome> {
  const r = step.request;
  const path = fillString(r.path, vars, true);
  const label = describeRequest(r.method, path);
  const headers = lowerHeaders(Object.fromEntries(Object.entries(r.headers ?? {}).map(([k, v]) => [k, fillString(v, vars)])));
  let body: string | undefined;
  if (r.rawBody !== undefined) body = r.rawBody;
  else if (r.body !== undefined) body = JSON.stringify(fillValue(r.body, vars));
  if (body !== undefined && !headers["content-type"]) headers["content-type"] = "application/json";

  const sent = body !== undefined ? ` (sent ${snippet(body, 60)})` : "";
  const reply = (text: string) => (text.length > 0 ? ` (the server answered: ${snippet(text, 80)})` : "");

  let res;
  try {
    res = await t.http({ method: r.method.toUpperCase(), path, headers, ...(body !== undefined ? { body } : {}) });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return { ok: false, message: `${label}${sent}: got no answer within 5 s — does the route send a response?` };
    }
    const why = err instanceof Error ? err.message : String(err);
    return { ok: false, serverFault: true, message: `${label}${sent}: the server stopped answering (${why})` };
  }
  const fault = res.status >= 500 ? { serverFault: true } : {};

  const allowed = Array.isArray(step.expect.status) ? step.expect.status : [step.expect.status];
  if (!allowed.includes(res.status)) {
    return { ok: false, ...fault, message: `${label} should answer ${allowed.join(" or ")}, got ${res.status}${sent}${reply(res.text)}` };
  }
  if (step.expect.emptyBody && res.text.length > 0) {
    return { ok: false, ...fault, message: `${label} should answer with an empty body, got: ${snippet(res.text, 80)}${sent}` };
  }

  const bodyChecks = step.expect.body ?? [];
  const wantsJson = bodyChecks.length > 0 || Object.keys(step.save ?? {}).length > 0;
  if (!wantsJson) return { ok: true, message: `${label} answered ${res.status}` };

  let json: unknown;
  try {
    json = JSON.parse(res.text);
  } catch {
    return { ok: false, ...fault, message: `${label} should answer JSON, got: ${snippet(res.text, 80)}${sent}` };
  }
  for (const c of bodyChecks) {
    const problem = checkBody(label, c, json);
    if (problem) return { ok: false, message: `${problem}${sent}` };
  }
  for (const [name, p] of Object.entries(step.save ?? {})) {
    const v = getAt(json, p);
    if (v === undefined || v === null || typeof v === "object") {
      return { ok: false, message: `${label}: "${p}" should be there to carry on, got ${show(v)}${sent}` };
    }
    vars[name] = String(v);
  }
  return { ok: true, message: `${label} answered ${res.status}` };
}

async function runSql(step: Extract<Step, { kind: "sql" }>, t: Transport, vars: Vars): Promise<Outcome> {
  if (!t.sql) return { ok: false, message: `this check needs the Lab database, which is not connected` };
  try {
    const params = (step.params ?? []).map((p) => fillString(p, vars));
    const { rows } = await t.sql(step.sql, params);
    if (step.expectRows !== undefined && rows.length !== step.expectRows) {
      return { ok: false, message: step.failMessage ?? `the database should have ${step.expectRows} matching row(s), got ${rows.length}` };
    }
    return { ok: true, message: `found ${rows.length} row(s)` };
  } catch (err) {
    return { ok: false, message: `the database query failed (${err instanceof Error ? err.message : String(err)})` };
  }
}

export async function runChallenge(
  ch: Challenge,
  t: Transport,
  opts: {
    signal?: AbortSignal;
    /** Called once per step, in order, right after its result is known (skipped steps included). */
    onCheck?: (check: CheckResult, index: number, total: number) => void;
  } = {},
): Promise<RunResult> {
  const vars: Vars = { rand: newRandomToken() };
  const checks: RunResult["checks"] = [];
  let failed = false;
  const report = (check: CheckResult, index: number) => {
    try {
      opts.onCheck?.(check, index, ch.steps.length);
    } catch {
      // A broken listener must never change the result of a check.
    }
  };
  for (const [index, step] of ch.steps.entries()) {
    if (failed) {
      const skipped = { name: step.name, ok: false, message: SKIPPED };
      checks.push(skipped);
      report(skipped, index);
      continue;
    }
    let outcome: Outcome;
    if (opts.signal?.aborted) outcome = { ok: false, message: "stopped before this check ran" };
    else {
      try {
        outcome = step.kind === "http" ? await runHttp(step, t, vars) : await runSql(step, t, vars);
      } catch (err) {
        outcome = { ok: false, message: err instanceof Error ? err.message : String(err) };
      }
    }
    if (!outcome.ok) failed = true;
    const check = { name: step.name, ...outcome };
    checks.push(check);
    report(check, index);
  }
  return { checks, passed: !failed };
}
