import type { NextConfig } from "next";

// NEXT_PUBLIC_API_URL is inlined at build time and falls back to localhost, so a
// Vercel build without it would deploy a site that can't reach the API. Fail loudly.
if (process.env.VERCEL && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL must be set for Vercel builds (see docs/deploy.md).");
}

const nextConfig: NextConfig = {
  transpilePackages: ["@backstack/shared"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
