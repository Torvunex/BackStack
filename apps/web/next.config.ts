import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@backstack/shared"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
