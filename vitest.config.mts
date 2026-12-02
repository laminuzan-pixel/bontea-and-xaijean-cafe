import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/server-only.ts", import.meta.url)),
    },
  },
  test: {
    env: { SESSION_SECRET: "test-session-secret" },
    testTimeout: 30_000,
    include: ["src/**/*.test.ts", "test/**/*.test.ts"], // e2e/ is Playwright
    fileParallelism: !process.env.TEST_DATABASE_URL, // one shared Neon branch: files take turns
    hookTimeout: 60_000,
  },
});
