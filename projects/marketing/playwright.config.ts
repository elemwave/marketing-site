import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // The retry only tells a test that fails always from one that fails sometimes:
  // a test that needed it fails the run.
  failOnFlakyTests: true,
  workers: 1,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  webServer: {
    command: `npm run start:export -- --listen ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: "**/nav-drawer.spec.ts" },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testIgnore: ["**/accessibility.spec.ts", "**/nav-drawer.spec.ts", "**/visual-regression.spec.ts"],
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testIgnore: ["**/accessibility.spec.ts", "**/nav-drawer.spec.ts", "**/visual-regression.spec.ts"],
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] },
      testIgnore: ["**/accessibility.spec.ts", "**/visual-regression.spec.ts"],
      // A test tagged `@desktop-only` sets its own viewport or measures a desktop
      // pace; the mobile project leaves it to the desktop ones.
      grepInvert: /@desktop-only/,
    },
  ],
});
