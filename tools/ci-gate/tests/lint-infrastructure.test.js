import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ROOT, shAsync } from "./sh.js";

/**
 * Time allowance, in milliseconds, for one lint run over a sandbox. A type-aware
 * run over the infrastructure took about 13 s on an idle machine; the full gate
 * runs the app and infrastructure suites beside it. Finite, so a hung lint fails.
 */
const LINT_TIMEOUT_MS = 120_000;

/**
 * `make lint` runs the infrastructure and root scripts passes from their own
 * directory (`cd /infra && eslint .`, `cd /scripts && eslint .`) beside the app's
 * `node_modules` volume mounted at `/node_modules`, and, for the infrastructure,
 * the `/config` and `/tools` mounts its tests import from. Each sandbox lays that
 * out under one parent: the area is copied, so its configuration resolves its
 * imports and the type program its files from the sandbox's own ancestry, and the
 * dependencies are linked. The eslint binary is the linked install's own, as
 * `npm run` puts it on the path in the container.
 */
const sandboxes = [];

function sandboxRoot(prefix) {
  const root = mkdtempSync(path.join(tmpdir(), prefix));
  sandboxes.push(root);
  symlinkSync(path.join(ROOT, "projects/marketing/node_modules"), path.join(root, "node_modules"));
  return root;
}

function infrastructureSandbox() {
  const root = sandboxRoot("lint-infra-");
  cpSync(path.join(ROOT, "config"), path.join(root, "config"), { recursive: true });
  cpSync(
    path.join(ROOT, "tools/inline-script-hashes"),
    path.join(root, "tools/inline-script-hashes"),
    {
      recursive: true,
    },
  );
  const skipped = ["node_modules", "cdk.out", "coverage"].map((entry) =>
    path.join(ROOT, "infra", entry),
  );
  cpSync(path.join(ROOT, "infra"), path.join(root, "infra"), {
    recursive: true,
    filter: (source) => !skipped.includes(source),
  });
  symlinkSync(path.join(ROOT, "infra/node_modules"), path.join(root, "infra/node_modules"));
  return path.join(root, "infra");
}

function scriptsSandbox() {
  const root = sandboxRoot("lint-scripts-");
  cpSync(path.join(ROOT, "scripts"), path.join(root, "scripts"), { recursive: true });
  return path.join(root, "scripts");
}

/**
 * Whether the area carries its own configuration. Without one, ESLint finds none in the
 * sandbox and prints no report, so the runs are skipped and every case fails on this.
 */
function configured(area) {
  return existsSync(path.join(area, "eslint.config.mjs"));
}

function expectConfigured(area) {
  expect(configured(area), `${path.basename(area)}/eslint.config.mjs is missing`).toBe(true);
}

function plant(area, files) {
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(area, file)), { recursive: true });
    writeFileSync(path.join(area, file), text);
  }
}

/** Run the area's pass as `make lint` does, and read ESLint's JSON report. */
async function lintArea(area) {
  const run = await shAsync("../node_modules/.bin/eslint --max-warnings 0 --format json .", {
    cwd: area,
    timeout: LINT_TIMEOUT_MS,
  });
  let results;
  try {
    results = JSON.parse(run.stdout);
  } catch {
    throw new Error(`eslint printed no report (exit ${run.status}):\n${run.stdout}\n${run.stderr}`);
  }
  return { status: run.status, results };
}

async function printConfig(area, file) {
  const run = await shAsync(`../node_modules/.bin/eslint --print-config ${file}`, {
    cwd: area,
    timeout: LINT_TIMEOUT_MS,
  });
  expect(run.status, run.stderr).toBe(0);
  return JSON.parse(run.stdout);
}

function severity(entry) {
  const level = Array.isArray(entry) ? entry[0] : entry;
  return { off: 0, warn: 1, error: 2 }[level] ?? level ?? 0;
}

function messagesFor(report, file) {
  const result = report.results.find((entry) => entry.filePath.endsWith(`/${file}`));
  expect(result, `${file} was not linted`).toBeDefined();
  return result.messages;
}

function problems(report) {
  return report.results.flatMap((entry) =>
    entry.messages.map((message) => `${entry.filePath}: ${message.ruleId} ${message.message}`),
  );
}

function expectSuppressionSettings(config) {
  expect(config.linterOptions.reportUnusedDisableDirectives).toBe(2);
  const entry = config.rules["@eslint-community/eslint-comments/require-description"];
  expect(severity(entry)).toBe(2);
  // A comment that closes a suppression or declares a global suppresses nothing, so it owes no reason.
  expect(entry[1]?.ignore).toEqual([
    "eslint-enable",
    "eslint-env",
    "exported",
    "global",
    "globals",
  ]);
}

/**
 * The written limits every lint area holds (EWM-227): 800 lines a file and a cognitive complexity
 * of 15 a function, with the length limit off for the area's tests and the complexity limit not.
 */
async function expectWrittenLimits(area, sourceFile, testFile) {
  plant(area, {
    [sourceFile]: "export const probe = 1;\n",
    [testFile]: "export const probe = 1;\n",
  });
  const sourceRules = (await printConfig(area, sourceFile)).rules;
  expect(sourceRules["max-lines"]).toEqual([2, { max: 800 }]);
  expect(sourceRules["sonarjs/cognitive-complexity"]).toEqual([2, 15]);
  const testRules = (await printConfig(area, testFile)).rules;
  expect(severity(testRules["max-lines"])).toBe(0);
  expect(severity(testRules["sonarjs/cognitive-complexity"])).toBe(2);
}

const UNAWAITED =
  "async function load(): Promise<void> {}\n\nexport function start(): void {\n  load();\n}\n";
const NON_NULL =
  "export function first(values: string[]): string {\n  return values.find(Boolean)!;\n}\n";

afterAll(() => {
  for (const root of sandboxes) rmSync(root, { recursive: true, force: true });
});

describe("infrastructure lint", () => {
  let clean;
  let again;
  let probes;
  let probeArea;

  beforeAll(async () => {
    const cleanArea = infrastructureSandbox();
    plant(cleanArea, {
      "cdk.out/probe.js": "const unused = 1;\n",
      "coverage/probe.js": "const unused = 1;\n",
    });
    probeArea = infrastructureSandbox();
    plant(probeArea, {
      "test/probe-any.test.ts": "export const value: any = 1;\n",
      "probe-type-import.ts":
        "import { Construct } from 'constructs';\n\nexport function scope(value: Construct): Construct {\n  return value;\n}\n",
      "probe-non-null.ts": NON_NULL,
      "test/probe-non-null.test.ts": NON_NULL,
      "probe-floating.ts": UNAWAITED,
      "probe-misused.ts":
        "async function load(): Promise<void> {}\n\nexport function start(items: string[]): void {\n  items.forEach(async () => {\n    await load();\n  });\n}\n",
      "probe-handled.ts":
        "async function load(): Promise<void> {}\n\nexport async function awaited(): Promise<void> {\n  await load();\n}\n\nexport function returned(): Promise<void> {\n  return load();\n}\n\nexport function caught(): void {\n  load().catch(() => undefined);\n}\n\nexport function discarded(): void {\n  void load();\n}\n",
      "probe-broken.ts": "export const = ;\n",
      "functions/probe.js": "var unused = 1;\n",
      "probe.mjs": "const unused = 1;\n",
    });
    if (!configured(probeArea)) return;
    [clean, probes] = await Promise.all([lintArea(cleanArea), lintArea(probeArea)]);
    again = await lintArea(cleanArea);
  }, 3 * LINT_TIMEOUT_MS);

  it("reports no problem for the infrastructure as delivered, and the same again on a second run", () => {
    expectConfigured(probeArea);
    expect(problems(clean)).toEqual([]);
    expect(clean.status).toBe(0);
    expect(
      clean.results
        .map((entry) => entry.filePath)
        .filter((file) => /\/(cdk\.out|coverage)\//.test(file)),
    ).toEqual([]);
    expect(again).toEqual(clean);
  });

  it("fails each rule the app holds, naming its file", () => {
    expectConfigured(probeArea);
    expect(probes.status).not.toBe(0);
    const ruleIds = (file) => messagesFor(probes, file).map((message) => message.ruleId);
    expect(ruleIds("test/probe-any.test.ts")).toContain("@typescript-eslint/no-explicit-any");
    expect(ruleIds("probe-type-import.ts")).toContain("@typescript-eslint/consistent-type-imports");
    expect(ruleIds("probe-non-null.ts")).toContain("@typescript-eslint/no-non-null-assertion");
    expect(ruleIds("probe-floating.ts")).toContain("@typescript-eslint/no-floating-promises");
    expect(ruleIds("probe-misused.ts")).toContain("@typescript-eslint/no-misused-promises");
    expect(messagesFor(probes, "test/probe-non-null.test.ts")).toEqual([]);
    expect(messagesFor(probes, "probe-handled.ts")).toEqual([]);
  });

  it("fails for a file that cannot be parsed, naming it", () => {
    expectConfigured(probeArea);
    const [message] = messagesFor(probes, "probe-broken.ts");
    expect(message.ruleId).toBeNull();
    expect(message.fatal).toBe(true);
    expect(message.message).toMatch(/Parsing error/);
  });

  it("reads any JavaScript file under infra/ under the recommended rules", () => {
    expectConfigured(probeArea);
    expect(messagesFor(probes, "functions/probe.js").map((message) => message.ruleId)).toContain(
      "no-unused-vars",
    );
    expect(messagesFor(probes, "probe.mjs").map((message) => message.ruleId)).toContain(
      "no-unused-vars",
    );
    expect(messagesFor(clean, "functions/viewer-request.js")).toEqual([]);
  });

  it(
    "holds the infrastructure to the same two suppression settings as the app",
    async () => {
      expectConfigured(probeArea);
      expectSuppressionSettings(await printConfig(probeArea, "probe-floating.ts"));
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "writes the length limit of 800 and the complexity limit of 15 in the area's configuration, the length limit off for its test path",
    async () => {
      expectConfigured(probeArea);
      await expectWrittenLimits(probeArea, "probe-length.js", "test/probe-length.js");
    },
    LINT_TIMEOUT_MS,
  );
});

describe("root scripts lint", () => {
  let clean;
  let probes;
  let probeArea;

  beforeAll(async () => {
    const cleanArea = scriptsSandbox();
    probeArea = scriptsSandbox();
    plant(probeArea, {
      "probe-unused.mjs": "const unused = 1;\n",
      "probe-floating.mjs": "async function load() {}\n\nload();\n",
      "probe-broken.mjs": "export const = ;\n",
    });
    if (!configured(probeArea)) return;
    [clean, probes] = await Promise.all([lintArea(cleanArea), lintArea(probeArea)]);
  }, 2 * LINT_TIMEOUT_MS);

  it("reports no problem for the root scripts as delivered", () => {
    expectConfigured(probeArea);
    expect(problems(clean)).toEqual([]);
    expect(clean.status).toBe(0);
    expect(clean.results.map((entry) => entry.filePath)).toEqual(
      expect.arrayContaining([expect.stringMatching(/\/lib\/duplication-report\.mjs$/)]),
    );
  });

  it("fails and names the file for an unused variable in a root script", () => {
    expectConfigured(probeArea);
    expect(probes.status).not.toBe(0);
    expect(messagesFor(probes, "probe-unused.mjs").map((message) => message.ruleId)).toContain(
      "no-unused-vars",
    );
  });

  it("applies no promise rule to a root script", () => {
    expectConfigured(probeArea);
    expect(messagesFor(probes, "probe-floating.mjs")).toEqual([]);
  });

  it("fails for a root script that cannot be parsed, naming it", () => {
    expectConfigured(probeArea);
    const [message] = messagesFor(probes, "probe-broken.mjs");
    expect(message.ruleId).toBeNull();
    expect(message.fatal).toBe(true);
  });

  it(
    "holds the root scripts to the same two suppression settings as the app",
    async () => {
      expectConfigured(probeArea);
      expectSuppressionSettings(await printConfig(probeArea, "probe-unused.mjs"));
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "writes the length limit of 800 and the complexity limit of 15 in the area's configuration, the length limit off for its test path",
    async () => {
      expectConfigured(probeArea);
      await expectWrittenLimits(probeArea, "probe-length.js", "probe-length.test.js");
    },
    LINT_TIMEOUT_MS,
  );
});
