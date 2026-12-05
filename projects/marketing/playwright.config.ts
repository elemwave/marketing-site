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
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      // nav-drawer.spec.ts: `mobile-chromium` is the only project narrower than the 761px
      // breakpoint that shows the Open menu button; lifted when another project's
      // viewport is narrower than that breakpoint.
      testIgnore: "**/nav-drawer.spec.ts",
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      // accessibility.spec.ts: its findings live in structure, names, contrast and target
      // sizes, which do not vary by engine, so `chromium` alone runs it; lifted when a
      // finding is shown to vary by engine.
      // nav-drawer.spec.ts: `mobile-chromium` is the only project narrower than the 761px
      // breakpoint that shows the Open menu button; lifted when another project's
      // viewport is narrower than that breakpoint.
      // visual-regression.spec.ts: its baselines are made for desktop Chromium alone, so
      // `chromium` alone runs it; lifted when a visual defect specific to another engine
      // reaches staging or production.
      testIgnore: ["**/accessibility.spec.ts", "**/nav-drawer.spec.ts", "**/visual-regression.spec.ts"],
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      // accessibility.spec.ts: its findings live in structure, names, contrast and target
      // sizes, which do not vary by engine, so `chromium` alone runs it; lifted when a
      // finding is shown to vary by engine.
      // nav-drawer.spec.ts: `mobile-chromium` is the only project narrower than the 761px
      // breakpoint that shows the Open menu button; lifted when another project's
      // viewport is narrower than that breakpoint.
      // visual-regression.spec.ts: its baselines are made for desktop Chromium alone, so
      // `chromium` alone runs it; lifted when a visual defect specific to another engine
      // reaches staging or production.
      testIgnore: ["**/accessibility.spec.ts", "**/nav-drawer.spec.ts", "**/visual-regression.spec.ts"],
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 5"] },
      // accessibility.spec.ts: its findings live in structure, names, contrast and target
      // sizes, which do not vary by engine, so `chromium` alone runs it; lifted when a
      // finding is shown to vary by engine.
      // visual-regression.spec.ts: its baselines are made for desktop Chromium alone, so
      // `chromium` alone runs it; lifted when a visual defect specific to another engine
      // reaches staging or production.
      testIgnore: ["**/accessibility.spec.ts", "**/visual-regression.spec.ts"],
      // A test tagged `@desktop-only` sets its own viewport or measures a desktop
      // pace; the mobile project leaves it to the desktop ones.
      grepInvert: /@desktop-only/,
    },
  ],
});
