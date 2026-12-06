import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * The app's lint rejects a promise nobody awaits or handles, and an inline
 * suppression that gives no reason or suppresses nothing (EWM-228).
 *
 * Each case lints planted text through the app's own configuration. The text
 * replaces the content of a file that exists and that `tsconfig.json` covers,
 * in memory only, because the type-aware rules need a file the project
 * service knows. Nothing is written.
 */
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Loading the configuration with type information and linting one file took
 * about 13 s on an idle machine, against vitest's 5 s default, and longer on a
 * host as loaded as the full gate can leave it. A warm-up pays the cold load
 * once, and every case that lints takes the same allowance. Finite, so a load
 * that hangs still fails.
 */
const COLD_LOAD_TIMEOUT_MS = 90_000;

const PRODUCT_CODE = "lib/booking/constants.ts";
const UNIT_TEST = "components/site/FailureScreen.test.tsx";
const BROWSER_SPEC = "e2e/smoke.spec.ts";
const COMPONENT = "components/home/CertificationsSection.tsx";
const UNTYPED_FILE = "eslint.config.mjs";

const PRESENT_SUPPRESSIONS = [
  "components/home/CertificationsSection.tsx",
  "components/home/ScienceSection.tsx",
  "components/partnerships/MarqueeLogo.tsx",
  "components/site/FailureScreen.tsx",
];

const FLOATING = "@typescript-eslint/no-floating-promises";
const MISUSED = "@typescript-eslint/no-misused-promises";
const REQUIRE_DESCRIPTION = "@eslint-community/eslint-comments/require-description";

const eslint = new ESLint({ cwd: projectRoot });

/**
 * The lint as `npm run lint` runs it, with the findings already in the code held
 * in the app's list of accepted findings (EWM-227), which this case's files appear in.
 */
const eslintHoldingAcceptedFindings = new ESLint({
  cwd: projectRoot,
  applySuppressions: true,
  suppressionsLocation: "eslint-suppressions.json",
});

async function lint(filePath, source) {
  const [result] = await eslint.lintText(source, {
    filePath: path.join(projectRoot, filePath),
  });
  return result.messages;
}

async function configFor(filePath) {
  return eslint.calculateConfigForFile(path.join(projectRoot, filePath));
}

/** The numeric severity the calculated configuration gives a rule: 0 when it is off or absent. */
async function severityOf(filePath, ruleId) {
  const entry = (await configFor(filePath)).rules?.[ruleId];
  const level = Array.isArray(entry) ? entry[0] : entry;
  return { off: 0, warn: 1, error: 2 }[level] ?? level ?? 0;
}

const UNAWAITED = `async function load(): Promise<void> {}

export function start(): void {
  load();
}
`;

describe("the app's promise and suppression rules", () => {
  beforeAll(async () => {
    await lint(PRODUCT_CODE, "export const probe = 1;\n");
  }, COLD_LOAD_TIMEOUT_MS);

  it(
    "reports a promise nobody awaits in product code, a unit test and a browser spec",
    async () => {
      for (const filePath of [PRODUCT_CODE, UNIT_TEST, BROWSER_SPEC]) {
        const messages = await lint(filePath, UNAWAITED);
        expect(
          messages.map((message) => message.ruleId),
          filePath,
        ).toContain(FLOATING);
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "reports an async function passed where a callback returning nothing is expected",
    async () => {
      const messages = await lint(
        PRODUCT_CODE,
        `async function load(): Promise<void> {}

export function start(items: string[]): void {
  items.forEach(async () => {
    await load();
  });
}
`,
      );
      expect(messages.map((message) => message.ruleId)).toContain(MISUSED);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "accepts a promise that is awaited, returned, caught or discarded with void",
    async () => {
      const messages = await lint(
        PRODUCT_CODE,
        `async function load(): Promise<void> {}

export async function awaited(): Promise<void> {
  await load();
}

export function returned(): Promise<void> {
  return load();
}

export function caught(): void {
  load().catch(() => undefined);
}

export function discarded(): void {
  void load();
}
`,
      );
      expect(messages).toEqual([]);
      expect(await severityOf(PRODUCT_CODE, FLOATING)).toBe(2);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "reads a file outside the type configuration without type information",
    async () => {
      const messages = await lint(
        UNTYPED_FILE,
        `async function load() {}

load();

export default [];
`,
      );
      expect(messages.filter((message) => message.ruleId === null)).toEqual([]);
      expect(messages.map((message) => message.ruleId)).not.toContain(FLOATING);
      expect(
        (await configFor(UNTYPED_FILE)).languageOptions?.parserOptions?.projectService,
      ).toBeFalsy();
      expect((await configFor(PRODUCT_CODE)).languageOptions?.parserOptions?.projectService).toBe(
        true,
      );
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "fails a suppression that gives no reason, or whose reason sits in a comment on the line above",
    async () => {
      const messages = await lint(
        PRODUCT_CODE,
        `// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const nextLine: any = 1;
export const sameLine: any = 2; // eslint-disable-line @typescript-eslint/no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any */
export const block: any = 3;
/* eslint-enable @typescript-eslint/no-explicit-any -- the block ends here */
// The reason sits on the line above, outside the directive.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const reasonAbove: any = 4;
`,
      );
      const reported = messages.filter((message) => message.ruleId === REQUIRE_DESCRIPTION);
      expect(reported.map((message) => message.line)).toEqual([1, 3, 4, 8]);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "asks a reason of a suppression only, not of a comment that closes one or declares a global",
    async () => {
      const messages = await lint(
        PRODUCT_CODE,
        `/* eslint-disable @typescript-eslint/no-explicit-any -- a block that gives its reason */
export const block: any = 1;
/* eslint-enable @typescript-eslint/no-explicit-any */
/* global PROBE_GLOBAL */
/* exported probeExported */
export const probeExported = 1;
/* eslint no-console: "off" */
`,
      );
      const reported = messages.filter((message) => message.ruleId === REQUIRE_DESCRIPTION);
      expect(reported.map((message) => message.line)).toEqual([7]);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "accepts a suppression that gives its reason and still silences its rule",
    async () => {
      const messages = await lint(
        COMPONENT,
        `export function Probe() {
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- the static export serves images as plain files */}
      <img src="/probe.png" alt="" />
    </div>
  );
}
`,
      );
      expect(messages).toEqual([]);
      expect(await severityOf(COMPONENT, REQUIRE_DESCRIPTION)).toBe(2);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "fails a suppression that silences nothing",
    async () => {
      const messages = await lint(
        COMPONENT,
        `export function Probe() {
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element -- there is no image on the next line */}
      <p>Probe</p>
    </div>
  );
}
`,
      );
      const unused = messages.filter((message) =>
        /Unused eslint-disable directive/.test(message.message),
      );
      expect(unused).toHaveLength(1);
      expect(unused[0].severity).toBe(2);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "gives each present suppression its reason in the comment itself",
    async () => {
      for (const filePath of PRESENT_SUPPRESSIONS) {
        const directives = readFileSync(path.join(projectRoot, filePath), "utf8")
          .split("\n")
          .filter((line) => line.includes("eslint-disable-next-line"));
        expect(directives.length, filePath).toBeGreaterThan(0);
        for (const directive of directives) {
          expect(directive, filePath).toMatch(
            /eslint-disable-next-line @next\/next\/(no-img-element|no-html-link-for-pages) -- \S/,
          );
        }
      }
      const results = await eslintHoldingAcceptedFindings.lintFiles(
        PRESENT_SUPPRESSIONS.map((filePath) => path.join(projectRoot, filePath)),
      );
      expect(results.flatMap((result) => result.messages)).toEqual([]);
    },
    COLD_LOAD_TIMEOUT_MS,
  );
});
