// Content Security Policy, sent in report-only mode: the browser blocks nothing and
// reports what it would have blocked to CSP_REPORT_PATH. Once the reports stay quiet
// on the live site, the same policy can be sent as Content-Security-Policy.
//
// Imported by next.config.ts, so it uses no "@/" paths.

export const CSP_REPORT_PATH = "/csp-report";
const DEFAULT_VIDEO_BASE = "https://www.youtube-nocookie.com/embed/";

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function buildCsp({ dev, apiUrl, videoBase }: { dev: boolean; apiUrl: string | undefined; videoBase?: string }): string {
  const api = originOf(apiUrl);
  const video = originOf(videoBase || DEFAULT_VIDEO_BASE);
  const policy: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js puts its page data in inline scripts, so 'unsafe-inline' stays until pages get
    // per-request nonces. 'wasm-unsafe-eval' runs the SQL try-it engine (sql.js).
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", ...(dev ? ["'unsafe-eval'"] : [])],
    // Motion and Next set inline styles.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    // The browser calls the API either through this site's /api path or at its own address.
    "connect-src": ["'self'", ...(api ? [api] : []), ...(dev ? ["ws:"] : [])],
    "frame-src": video ? [video] : ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "report-uri": [CSP_REPORT_PATH],
    "report-to": ["csp"],
  };
  return Object.entries(policy)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

export type CspReport = { directive: string; blocked?: string; page?: string; source?: string; line?: number };

const MAX_REPORTS = 10;
const MAX_TEXT = 100;

function text(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value.slice(0, MAX_TEXT) : undefined;
}

// Reports carry full page addresses, and some hold secrets in the query string (a password
// reset link). Keep the origin and path of foreign addresses, and only the path of our own.
function address(value: unknown, pathOnly: boolean): string | undefined {
  if (typeof value !== "string" || value === "") return undefined;
  try {
    const url = new URL(value);
    return (pathOnly ? url.pathname : url.origin + url.pathname).slice(0, MAX_TEXT);
  } catch {
    return text(value); // "inline", "eval", "data" and similar keywords
  }
}

function toReport(raw: Record<string, unknown>): CspReport | null {
  const directive = text(raw["effective-directive"] ?? raw["violated-directive"] ?? raw.effectiveDirective);
  if (!directive) return null;
  const report: CspReport = { directive };
  const blocked = address(raw["blocked-uri"] ?? raw.blockedURL, false);
  const page = address(raw["document-uri"] ?? raw.documentURL, true);
  const source = address(raw["source-file"] ?? raw.sourceFile, true);
  const line = raw["line-number"] ?? raw.lineNumber;
  if (blocked) report.blocked = blocked;
  if (page) report.page = page;
  if (source) report.source = source;
  if (typeof line === "number") report.line = line;
  return report;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Reads a report body in either format browsers send: the older report-uri one
 *  ({"csp-report": {...}}) or the Reporting API one ([{type, body}]). Never throws. */
export function readCspReports(body: string): CspReport[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return [];
  }
  const raws: unknown[] = Array.isArray(parsed)
    ? parsed.filter((r) => isObject(r) && r.type === "csp-violation").map((r) => (r as Record<string, unknown>).body)
    : isObject(parsed)
      ? [parsed["csp-report"]]
      : [];
  return raws
    .filter(isObject)
    .slice(0, MAX_REPORTS)
    .map(toReport)
    .filter((r): r is CspReport => r !== null);
}

const WINDOW_MS = 60_000;
const PER_WINDOW = 20;

/** A small per-visitor limit, so one page can't flood the logs. */
export function takeReportSlot(counts: Map<string, { start: number; n: number }>, key: string, now: number): boolean {
  for (const [k, entry] of counts) if (now - entry.start >= WINDOW_MS) counts.delete(k);
  const entry = counts.get(key);
  if (!entry) {
    counts.set(key, { start: now, n: 1 });
    return true;
  }
  if (entry.n >= PER_WINDOW) return false;
  entry.n += 1;
  return true;
}
