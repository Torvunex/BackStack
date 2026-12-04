import { defineConfig } from "vitest/config";
// Each project sets its own test options (see apps/api/vitest.config.ts).
export default defineConfig({ test: { projects: ["apps/*", "packages/*"] } });
