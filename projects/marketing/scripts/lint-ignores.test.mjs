import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

/**
 * A guard that the app's lint reads the source, not what the browser tests
 * leave behind (EWM-186).
 *
 * `make e2e` runs Playwright under `CI`, whose `html` reporter writes
 * `playwright-report/` (with the minified trace viewer under `trace/`) and
 * whose runner writes `test-results/`. Both are git-ignored, but ESLint does
 * not read `.gitignore`, so a second `make lint` in the same checkout used to
 * fail on thousands of problems in those bundles.
 */
const appRoot = path.resolve(fileURLToPath(import.meta.url), "../..");
const linter = new ESLint({ cwd: appRoot });

/** The first query builds the whole configuration cold (see EWM-128). */
const CONFIG_LOAD_ALLOWANCE_MS = 15_000;

const isIgnored = (relativePath) => linter.isPathIgnored(path.join(appRoot, relativePath));

describe("the app lint's ignored paths", () => {
  it(
    "ignores the Playwright report and test results the browser tests leave behind",
    async () => {
      for (const file of [
        "playwright-report/trace/sw.bundle.js",
        "playwright-report/trace/assets/codeMirrorModule-probe.js",
        "test-results/smoke-chromium/probe.js",
      ]) {
        expect(await isIgnored(file), file).toBe(true);
      }
    },
    CONFIG_LOAD_ALLOWANCE_MS,
  );

  it(
    "still lints the app's source, tests and configuration",
    async () => {
      for (const file of [
        "app/layout.tsx",
        "components/site/Header.tsx",
        "e2e/smoke.spec.ts",
        "playwright.config.ts",
        "scripts/lint-plugins.test.mjs",
      ]) {
        expect(await isIgnored(file), file).toBe(false);
      }
    },
    CONFIG_LOAD_ALLOWANCE_MS,
  );
});
