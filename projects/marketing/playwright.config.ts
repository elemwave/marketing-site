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
  if (!/^\d+$/.test(value) || Number(value) < 1) {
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
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      // nav-drawer.spec.ts: the Open menu button shows only below the 761px breakpoint and
      // this project's viewport is wider, so `mobile-chromium` alone runs it; lifted when
      // this project's viewport is narrower than that breakpoint.
      testIgnore: "**/nav-drawer.spec.ts",
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      // accessibility.spec.ts: its findings live in structure, names, contrast and target
      // sizes, which do not vary by engine, so `chromium` alone runs it; lifted when a
      // finding is shown to vary by engine.
      // nav-drawer.spec.ts: the Open menu button shows only below the 761px breakpoint and
      // this project's viewport is wider, so `mobile-chromium` alone runs it; lifted when
      // this project's viewport is narrower than that breakpoint.
      // visual-regression.spec.ts: its baselines are made for desktop Chromium alone, so
      // `chromium` alone runs it; lifted when a visual defect specific to another engine
      // reaches staging or production.
      testIgnore: [
        "**/accessibility.spec.ts",
        "**/nav-drawer.spec.ts",
        "**/visual-regression.spec.ts",
      ],
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      // accessibility.spec.ts: its findings live in structure, names, contrast and target
      // sizes, which do not vary by engine, so `chromium` alone runs it; lifted when a
      // finding is shown to vary by engine.
      // nav-drawer.spec.ts: the Open menu button shows only below the 761px breakpoint and
      // this project's viewport is wider, so `mobile-chromium` alone runs it; lifted when
      // this project's viewport is narrower than that breakpoint.
      // visual-regression.spec.ts: its baselines are made for desktop Chromium alone, so
      // `chromium` alone runs it; lifted when a visual defect specific to another engine
      // reaches staging or production.
      testIgnore: [
        "**/accessibility.spec.ts",
        "**/nav-drawer.spec.ts",
        "**/visual-regression.spec.ts",
      ],
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] },
      // accessibility.spec.ts: this project shares `chromium`'s engine, and the file already
      // scans every page at the 375 by 812 phone width inside `chromium`, so it is left out
      // here; lifted when that phone-width scan leaves `chromium`, or a finding is shown to
      // vary with the device profile rather than the width.
      // visual-regression.spec.ts: its baselines exist for the `chromium` project at desktop
      // width alone, so this project's phone viewport has none to compare against; lifted
      // when a visual defect at phone width reaches staging or production.
      testIgnore: ["**/accessibility.spec.ts", "**/visual-regression.spec.ts"],
      // A test tagged `@desktop-only` sets its own viewport or measures a desktop
      // pace; the mobile project leaves it to the desktop ones.
      grepInvert: /@desktop-only/,
    },
  ],
});
