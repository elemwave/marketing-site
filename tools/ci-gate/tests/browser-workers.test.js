import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ROOT, executableLines, readRepoFile } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

/**
 * Hosted CI may run the browser suite on more than one worker; every other
 * caller of `make e2e` — the gate at a desk or on an Overboards worker — keeps
 * one. `make e2e` sets `CI` on every machine, so the count arrives through its
 * own variable, `E2E_WORKERS`, which only the CI step names.
 *
 * These cases evaluate `playwright.config.ts`, as browser-retries.test.js does,
 * so the count is judged by what Playwright receives.
 */
async function loadConfig(env) {
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  vi.resetModules();
  return (await import("../../../projects/marketing/playwright.config.ts")).default;
}

// Each loading case evaluates `playwright.config.ts` cold: about 2 s alone, and
// past vitest's 5 s default while the gate runs the app and infrastructure
// suites side by side. Finite, so a load that hangs still fails the case.
const COLD_LOAD_TIMEOUT_MS = 90_000;

describe("browser test workers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it(
    "runs one worker when E2E_WORKERS is not named, with CI set",
    async () => {
      expect((await loadConfig({ CI: "1", E2E_WORKERS: undefined })).workers).toBe(1);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "runs one worker when E2E_WORKERS is not named, without CI",
    async () => {
      expect((await loadConfig({ CI: "", E2E_WORKERS: undefined })).workers).toBe(1);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "runs two workers when E2E_WORKERS is 2",
    async () => {
      expect((await loadConfig({ CI: "1", E2E_WORKERS: "2" })).workers).toBe(2);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "refuses a worker count that is empty, zero, negative, fractional, signed, written in exponent form, padded with spaces or not a number",
    async () => {
      for (const value of ["", "0", "-1", "1.5", "2.0", "+2", "1e1", " 2 ", "two"]) {
        const refusal = await loadConfig({ CI: "1", E2E_WORKERS: value }).then(
          () => null,
          (error) => error,
        );

        expect(refusal, `E2E_WORKERS=${JSON.stringify(value)} was accepted`).toBeInstanceOf(Error);
        expect(refusal.message).toContain("E2E_WORKERS");
        expect(refusal.message).toContain(JSON.stringify(value));
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "accepts a zero-padded count as the whole number it spells",
    async () => {
      expect((await loadConfig({ CI: "1", E2E_WORKERS: "02" })).workers).toBe(2);
    },
    COLD_LOAD_TIMEOUT_MS,
  );
});

/** The recipe lines of the Makefile target `name`, comment lines removed. */
function makeRecipe(name) {
  const recipe = new RegExp(`^${name}: ## .*\\n((?:\\t.*\\n)+)`, "m").exec(
    executableLines(readRepoFile("Makefile")).join("\n"),
  );
  expect(recipe, `no ${name} recipe in the Makefile`).not.toBeNull();
  return recipe[1];
}

/**
 * Only the text of the Makefile and the CI workflow shows how the count gets
 * from the CI step through make into the Playwright container.
 */
describe("the browser worker count reaches Playwright from hosted CI alone", () => {
  it("defaults E2E_WORKERS to one in the Makefile", () => {
    expect(executableLines(readRepoFile("Makefile"))).toContain("E2E_WORKERS ?= 1");
  });

  it("passes E2E_WORKERS into the Playwright container from make e2e", () => {
    expect(makeRecipe("e2e")).toContain("-e E2E_WORKERS=$(E2E_WORKERS)");
  });

  it("names two workers only in the CI Browser tests step", () => {
    const workflow = parse(readRepoFile(".github/workflows/ci.yml"));
    const steps = workflow.jobs.app.steps.filter((step) => step.name === "Browser tests");

    expect(steps).toHaveLength(1);
    expect(steps[0].run).toBe("make e2e E2E_WORKERS=2");
    expect(makeRecipe("e2e-update-visuals")).not.toContain("E2E_WORKERS");
  });
});
