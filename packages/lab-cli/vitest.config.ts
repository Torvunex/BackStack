import { defineConfig } from "vitest/config";

// The database tests share backstack_lab_test and backstack_lab_other, so files run one at a time.
export default defineConfig({ test: { include: ["src/**/*.test.ts"], fileParallelism: false } });
