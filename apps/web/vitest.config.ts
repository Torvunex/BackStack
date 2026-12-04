import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { name: "@backstack/web", exclude: [...configDefaults.exclude, "**/.next/**", "**/dist/**"] },
});
