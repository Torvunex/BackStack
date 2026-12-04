import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./vitest.setup.ts"],
    // Test files share one local Postgres and TRUNCATE tables, so run them one at a time.
    fileParallelism: false,
    // Vitest 5 no longer skips dist/ by default; don't run the compiled tests.
    exclude: [...configDefaults.exclude, "**/dist/**"],
  },
});
