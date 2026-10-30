import { defineConfig, devices } from "@playwright/test";

// Load apps/web/.env.local so tests share the app's DATABASE_URL and
// PAYSTACK_SECRET_KEY (Node 20.12+).
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI provides env vars directly.
}

/**
 * End-to-end tests. Needs the local stack running and seeded:
 *   pnpm exec supabase start && pnpm exec supabase db reset && pnpm db:seed:all
 * Then: pnpm --filter web test:e2e
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // Every spec signs people up and enrols authenticators against the one
  // local Supabase; more than two at once overloads it ("request timed out").
  workers: process.env.CI ? 1 : 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // E2E_BROWSER_CHANNEL=chrome uses your installed Google Chrome instead
        // of Playwright's downloaded Chromium (no `playwright install` needed).
        channel: process.env.E2E_BROWSER_CHANNEL || undefined,
      },
    },
  ],
  webServer: {
    // CI tests the production build; locally the dev server is faster.
    command: process.env.CI ? "pnpm build && pnpm start" : "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: process.env.CI ? 300_000 : 120_000,
  },
});
