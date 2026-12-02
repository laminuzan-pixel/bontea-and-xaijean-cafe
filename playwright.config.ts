import { randomUUID } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// Smoke tests against a production build on a throwaway in-memory database (DATABASE_URL=pglite:memory).
// Run `npm run test:e2e` (builds first). Values below are generated per run and exist only in that database.
const PORT = 3200;
process.env.E2E_OWNER_EMAIL ??= "owner@e2e.test";
process.env.E2E_OWNER_PASSWORD ??= randomUUID(); // workers inherit it, so tests can sign in

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1, // one shared database: Order numbers and Staff are easier to reason about in sequence
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "phone", testMatch: /kiosk/, use: { ...devices["Pixel 7"] } },
    { name: "tablet", testMatch: /pos/, use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "pglite:memory",
      SEED_OPEN_ALL_DAY: "1",
      SESSION_SECRET: randomUUID(),
      OWNER_SEED_EMAIL: process.env.E2E_OWNER_EMAIL,
      OWNER_SEED_PASSWORD: process.env.E2E_OWNER_PASSWORD,
    },
  },
});
