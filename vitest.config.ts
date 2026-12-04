import { defineConfig } from "vitest/config";
// Test files share one local Postgres, so run files one at a time.
export default defineConfig({ test: { projects: ["apps/*", "packages/*"], fileParallelism: false } });
