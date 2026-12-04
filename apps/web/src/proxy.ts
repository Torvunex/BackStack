import { NextResponse, type NextRequest } from "next/server";

/**
 * Forwards /api/* to the backend so the browser only ever talks to this site:
 * the session cookie then belongs to this domain, with no custom domain needed.
 *
 * Every request reaches the API from this server's address, so we also pass the
 * visitor's real IP (which Vercel sets) plus a shared secret. The API trusts the
 * IP only when the secret matches, so per-visitor rate limits can't be spoofed.
 */
export function proxy(request: NextRequest) {
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";
  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, apiUrl);

  const headers = new Headers(request.headers);
  // Never pass through values a visitor sent themselves.
  headers.delete("x-proxy-secret");
  headers.delete("x-client-ip");

  const secret = process.env.PROXY_SECRET;
  const clientIp = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (secret && clientIp) {
    headers.set("x-proxy-secret", secret);
    headers.set("x-client-ip", clientIp);
  }

  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/api/:path*" };
