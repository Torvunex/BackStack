import { readCspReports, takeReportSlot } from "@/lib/csp";

// Browsers post here when the report-only Content Security Policy (next.config.ts) would
// have blocked something. Reports go to the server log (Vercel runtime logs), trimmed:
// no query strings, at most 10 per request, 20 requests a minute per visitor.
// Not under /api, which src/proxy.ts forwards to the backend.

const MAX_BODY = 16_384;
const counts = new Map<string, { start: number; n: number }>();

export async function POST(request: Request): Promise<Response> {
  const done = new Response(null, { status: 204 });
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!takeReportSlot(counts, ip, Date.now())) return done;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return done;
  const body = await request.text();
  if (body.length > MAX_BODY) return done;
  for (const report of readCspReports(body)) console.warn("csp-report", JSON.stringify(report));
  return done;
}
