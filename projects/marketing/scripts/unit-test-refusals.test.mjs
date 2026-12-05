import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

/**
 * The unit run's refusals (EWM-232): `allowOnly: false` and
 * `expect.requireAssertions` in `vitest.config.mjs`, shown by Vitest itself.
 *
 * The planted fixtures sit outside the run's `include`, so only this test runs
 * them: a child Vitest loads the shared configuration, narrowed to the fixtures,
 * and its own JSON report is read back.
 */
const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const focused = "test/runner-refusals/focused.fixture.mjs";
const unasserted = "test/runner-refusals/unasserted.fixture.mjs";

/** Each case starts a child Vitest with its own jsdom environment. */
const CHILD_RUN_ALLOWANCE_MS = 60_000;

const RUN_FIXTURES = `
import { startVitest } from "vitest/node";
const [outputFile, ...files] = process.argv.slice(1);
const vitest = await startVitest(
  "test",
  files,
  { watch: false, reporters: ["json"], outputFile },
  { test: { include: files } },
);
await vitest?.close();
`;

const reportDir = mkdtempSync(path.join(tmpdir(), "unit-test-refusals-"));

afterAll(() => {
  rmSync(reportDir, { recursive: true, force: true });
});

// This run's own markers are dropped so the child is an ordinary run, and CI is set only when asked.
const childEnvironment = (ci) => {
  const inherited = Object.entries(process.env).filter(
    ([key]) => !key.startsWith("VITEST") && key !== "CI",
  );
  return { ...Object.fromEntries(inherited), ...(ci ? { CI: "1" } : {}) };
};

const runFixtures = (ci) => {
  const outputFile = path.join(reportDir, ci ? "with-ci.json" : "without-ci.json");
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", RUN_FIXTURES, outputFile, focused, unasserted],
    { cwd: appRoot, env: childEnvironment(ci), encoding: "utf8" },
  );
  const report = JSON.parse(readFileSync(outputFile, "utf8"));
  const outcome = (fixture, title) => {
    const file = report.testResults.find(({ name }) => name === path.join(appRoot, fixture));
    const result = file?.assertionResults.find((test) => test.title === title);
    return { status: result?.status, message: result?.failureMessages.join("\n") ?? "" };
  };
  return { exitStatus: child.status, outcome };
};

describe.each([
  { label: "without the CI marker", ci: false },
  { label: "with the CI marker", ci: true },
])("the unit test run $label", ({ ci }) => {
  it(
    "passes an asserting test, refuses a focused and an assertion-free one by name, and leaves a skip unjudged",
    () => {
      const { exitStatus, outcome } = runFixtures(ci);

      expect(outcome(unasserted, "makes an assertion").status).toBe("passed");
      expect(outcome(focused, "runs focused")).toEqual({
        status: "failed",
        message: expect.stringContaining("Unexpected .only modifier"),
      });
      expect(outcome(unasserted, "makes no assertion")).toEqual({
        status: "failed",
        message: expect.stringContaining("expected any number of assertion, but got none"),
      });
      expect(outcome(unasserted, "is skipped without an assertion").status).toBe("skipped");
      expect(exitStatus).not.toBe(0);
    },
    CHILD_RUN_ALLOWANCE_MS,
  );
});
