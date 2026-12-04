import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// NEXT_PUBLIC_API_URL is inlined at build time and falls back to localhost, so a
// Vercel build without it would deploy a site that can't reach the API. Fail loudly.
if (process.env.VERCEL && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL must be set for Vercel builds (see docs/deploy.md).");
}

// Repo root: lessons live in /content there, outside this app.
const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

const nextConfig: NextConfig = {
  async rewrites() {
  return [
    { source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/:path*` },
  ];
},
  transpilePackages: ["@backstack/shared"],
  // Lessons are read from disk at request time, which file tracing cannot see.
  // Bundle them with the lesson routes so they exist in the deployed functions.
  outputFileTracingRoot: repoRoot,
  outputFileTracingIncludes: {
    "/learn": ["../../content/**/*"],
    "/learn/[slug]": ["../../content/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
