import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests: real user journeys, accessibility (axe), responsive layout and cross-browser checks.
 *   npm run test:e2e                         builds and serves the app on :3100, runs every browser
 *   E2E_BASE_URL=https://… npm run test:e2e  runs against a deployed site instead
 * Visual snapshots (@visual) are platform-specific and only run when asked: npm run test:visual
 */
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  grepInvert: process.env.VISUAL ? undefined : /@visual/,
  use: { baseURL: BASE, trace: "retain-on-failure", screenshot: "only-on-failure", locale: "en-IN" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 14"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command:
          "CSP_ALLOW_HTTP=1 NEXT_PUBLIC_TELEMETRY=off NEXT_DIST_DIR=.next-e2e npm run build && NEXT_DIST_DIR=.next-e2e npx next start -p 3100",
        url: BASE,
        timeout: 300_000,
        reuseExistingServer: false,
      },
});
