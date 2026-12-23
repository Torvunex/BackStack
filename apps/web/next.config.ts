import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { buildCsp, CSP_REPORT_PATH } from "./src/lib/csp";

// NEXT_PUBLIC_API_URL is inlined at build time and falls back to localhost, so a
// production build without it would deploy a site that can't reach the API. Fail loudly.
// Preview builds don't need it: an empty value makes the browser call /api/* on the
// preview's own address, which src/proxy.ts forwards, the same path production takes.
const isVercelPreview = process.env.VERCEL_ENV === "preview";
const apiUrlMissing = !process.env.NEXT_PUBLIC_API_URL;
if (process.env.VERCEL && apiUrlMissing && !isVercelPreview) {
  throw new Error("NEXT_PUBLIC_API_URL must be set for Vercel production builds (see docs/deploy.md).");
}

// Repo root: lessons live in /content there, outside this app.
const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Sent on every page. The enforced policy is only frame-ancestors, which stops other sites
// from framing the login page (clickjacking). The full policy runs in report-only mode
// (src/lib/csp.ts): the browser blocks nothing and posts what it would block to /csp-report.
const cspReportOnly = buildCsp({
  dev: process.env.NODE_ENV !== "production",
  // Same fallback as src/lib/api.ts; an empty value means this site's own /api path.
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  videoBase: process.env.NEXT_PUBLIC_VIDEO_EMBED_BASE,
});
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
  { key: "Reporting-Endpoints", value: `csp="${CSP_REPORT_PATH}"` },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(isVercelPreview && apiUrlMissing ? { env: { NEXT_PUBLIC_API_URL: "" } } : {}),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // /api/* is forwarded to the backend by src/proxy.ts (it also adds the visitor IP).
  transpilePackages: ["@backstack/shared", "@backstack/challenges"],
  // Lessons are read from disk at request time, which file tracing cannot see.
  // Bundle them with every route: the root layout reads them for the sidebar.
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    "/**": ["../../content/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
