import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

// One worker unless the caller names a count: only hosted CI does
// (`make e2e E2E_WORKERS=2`), so the gate at a desk or on a worker keeps one.
// A count is decimal digits alone with a value of at least 1; anything else
// stops the run before a test starts, rather than measuring the wrong setup.
function workerCount(value: string | undefined): number {
  if (value === undefined) {
    return 1;
  }
  if (!/^[0-9]+$/.test(value) || Number(value) < 1) {
    throw new Error(
      `E2E_WORKERS must be a whole number of at least 1, written in digits alone; got ${JSON.stringify(value)}`,
    );
  }
  return Number(value);
}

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
  workers: workerCount(process.env.E2E_WORKERS),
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
