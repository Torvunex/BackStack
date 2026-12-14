import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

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

// Sent on every page. No full Content-Security-Policy yet: only frame-ancestors,
// which stops other sites from framing the login page (clickjacking).
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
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
