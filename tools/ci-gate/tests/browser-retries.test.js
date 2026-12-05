import { afterEach, describe, expect, it, vi } from "vitest";
import { readRepoFile } from "./sh.js";

/**
 * `make e2e` sets `CI`, the browser suite retries a failed test once under it,
 * and a test that needed that retry fails the run: the retry only tells a test
 * that fails always from one that fails sometimes.
 * See specs/decisions/verification-gate-tiers-and-ci-parity.md.
 *
 * The first three cases evaluate `playwright.config.ts` and read the settings
 * Playwright receives, so a commented-out line or a respelling with the same
 * meaning is judged by what it does, not by how it is written.
 */
async function loadConfig(ci) {
  vi.stubEnv("CI", ci);
  vi.resetModules();
  return (await import("../../../projects/marketing/playwright.config.ts")).default;
}

// Each loading case evaluates `playwright.config.ts` cold: about 2 s alone, and
// past vitest's 5 s default while the gate runs the app and infrastructure
// suites side by side. Finite, so a load that hangs still fails the case.
const COLD_LOAD_TIMEOUT_MS = 90_000;

describe("browser test retries", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it(
    "fails the run when a test passes only on its retry",
    async () => {
      expect((await loadConfig("1")).failOnFlakyTests).toBe(true);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "keeps the single retry under CI, so the report still marks the test flaky",
    async () => {
      expect((await loadConfig("1")).retries).toBe(1);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "retries nothing without CI, so a bare run is unchanged",
    async () => {
      expect((await loadConfig("")).retries).toBe(0);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it("is the setting make e2e runs under, since it sets CI", () => {
    const recipe = /^e2e: ## .*\n((?:\t.*\n)+)/m.exec(readRepoFile("Makefile"));

    expect(recipe).not.toBeNull();
    expect(recipe[1]).toMatch(/-e CI=1 /);
    expect(recipe[1]).toMatch(/npx playwright test$/m);
  });
});
