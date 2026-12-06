import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";
import * as appConfig from "../eslint.config.mjs";

/**
 * File length and complexity are held by the app's own lint, at limits written
 * in `eslint.config.mjs`, beside the rest of the complexity rule set (EWM-227).
 *
 * Every case lints planted text in memory at the path of a file that exists,
 * so the type-aware rules find it in the project service; nothing is written.
 */
const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * About 230 complexity rules join the type-aware configuration, so the first
 * lint loads cold, as `lint-rules.test.mjs` records. The warm-up pays that once
 * and every case takes the same finite allowance.
 */
const COLD_LOAD_TIMEOUT_MS = 90_000;

const LENGTH = "max-lines";
const COMPLEXITY = "sonarjs/cognitive-complexity";
const PRODUCT_FILE = "lib/booking/constants.ts";
const UNIT_TEST = "components/site/FailureScreen.test.tsx";
const MODULE_SCRIPT = "eslint.config.mjs";
const REFUSAL_FIXTURES = [
  "test/runner-refusals/unasserted.fixture.mjs",
  "test/runner-refusals/focused.fixture.mjs",
];

const linter = new ESLint({ cwd: appRoot });

/** Every finding ESLint reports for `source` planted at `relativePath`. */
async function findingsAt(relativePath, source) {
  const results = await linter.lintText(source, { filePath: path.join(appRoot, relativePath) });
  return results.flatMap((result) => result.messages);
}

const ruleIdsOf = (findings) => findings.map((finding) => finding.ruleId);

/** A module of `count` lines, each one exported constant, ending in a newline. */
const constantsOfLength = (count) =>
  Array.from({ length: count }, (_, index) => `export const line${index} = ${index};`).join("\n") +
  "\n";

/** A function whose cognitive complexity is `score`: one unnested `if` adds one each. */
const functionScoring = (score) => {
  const branches = Array.from(
    { length: score },
    (_, index) => `  if (value === ${index}) {\n    total += ${index + 1};\n  }`,
  );
  return `export function weigh(value: number): number {\n  let total = 0;\n${branches.join("\n")}\n  return total;\n}\n`;
};

describe("the app's length and complexity limits", () => {
  beforeAll(async () => {
    await findingsAt(PRODUCT_FILE, "export const warmUp = 1;\n");
  }, COLD_LOAD_TIMEOUT_MS);

  it(
    "writes the 800-line limit and the complexity limit of 15 as numbers in the app's configuration",
    async () => {
      const { rules } = await linter.calculateConfigForFile(path.join(appRoot, PRODUCT_FILE));
      expect(rules[LENGTH]).toEqual([2, { max: 800 }]);
      expect(rules[COMPLEXITY]).toEqual([2, 15]);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "holds every file kind the app's lint reads to both limits, .jsx and .cts included",
    async () => {
      for (const kind of ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"]) {
        const filePath = `lib/probe-kind.${kind}`;
        const { rules } = await linter.calculateConfigForFile(path.join(appRoot, filePath));
        expect(rules?.[LENGTH], filePath).toEqual([2, { max: 800 }]);
        expect(rules?.[COMPLEXITY], filePath).toEqual([2, 15]);
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "fails a product file of 801 lines, naming the length rule and the limit, and accepts one of 800",
    async () => {
      const over = (await findingsAt(PRODUCT_FILE, constantsOfLength(801))).filter(
        (finding) => finding.ruleId === LENGTH,
      );
      expect(over).toHaveLength(1);
      expect(over[0].severity).toBe(2);
      expect(over[0].message).toContain("800");
      const atLimit = await findingsAt(PRODUCT_FILE, constantsOfLength(800));
      expect(ruleIdsOf(atLimit)).not.toContain(LENGTH);
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "raises no length finding for a unit test, a browser spec, a test helper and a test fixture over 800 lines",
    async () => {
      const tooLong = constantsOfLength(801);
      expect(ruleIdsOf(await findingsAt(PRODUCT_FILE, tooLong))).toContain(LENGTH);
      for (const testFile of [
        UNIT_TEST,
        "e2e/smoke.spec.ts",
        "test/item-tabs.ts",
        "e2e/fixtures/mp4-samples.ts",
      ]) {
        expect(ruleIdsOf(await findingsAt(testFile, tooLong)), testFile).not.toContain(LENGTH);
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "fails a function that scores 16, in product code and in a test, and accepts one that scores 15",
    async () => {
      for (const filePath of [PRODUCT_FILE, UNIT_TEST]) {
        const over = (await findingsAt(filePath, functionScoring(16))).filter(
          (finding) => finding.ruleId === COMPLEXITY,
        );
        expect(
          over.map((finding) => [finding.line, finding.severity]),
          filePath,
        ).toEqual([[1, 2]]);
        const atLimit = await findingsAt(filePath, functionScoring(15));
        expect(ruleIdsOf(atLimit), filePath).not.toContain(COMPLEXITY);
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "still applies the complexity rule set's test rules and its other rules to the app",
    async () => {
      const unitTestFindings = await findingsAt(
        UNIT_TEST,
        `import { it } from "vitest";\n\nit("checks nothing", () => {\n  const probe = 1;\n  void probe;\n});\n\nit.skip("is put off", () => {});\n`,
      );
      const scriptFindings = await findingsAt(
        MODULE_SCRIPT,
        `const pending = [];\nfor (const item of pending) {\n  console.log(item);\n}\n\nexport default [];\n`,
      );
      const severityByRule = Object.fromEntries(
        [...unitTestFindings, ...scriptFindings].map((finding) => [
          finding.ruleId,
          finding.severity,
        ]),
      );
      expect(severityByRule).toMatchObject({
        "sonarjs/assertions-in-tests": 2,
        "sonarjs/no-skipped-tests": 2,
        "sonarjs/no-empty-collection": 2,
      });
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it(
    "keeps the rest of the complexity rule set off the planted runner-refusal fixtures while the ordinary rules still read them",
    async () => {
      const [fixture] = REFUSAL_FIXTURES;
      const source = readFileSync(path.join(appRoot, fixture), "utf8");
      const asAnyTest = await findingsAt("scripts/lint-rules.test.mjs", source);
      expect(ruleIdsOf(asAnyTest)).toContain("sonarjs/assertions-in-tests");
      const asFixture = ruleIdsOf(await findingsAt(fixture, source));
      expect(
        asFixture.filter((ruleId) => ruleId?.startsWith("sonarjs/") && ruleId !== COMPLEXITY),
      ).toEqual([]);
      for (const planted of REFUSAL_FIXTURES) {
        expect(await linter.isPathIgnored(path.join(appRoot, planted)), planted).toBe(false);
      }
    },
    COLD_LOAD_TIMEOUT_MS,
  );

  it("exports the rules the re-record may hold", () => {
    expect(Object.keys(appConfig.shapeRules ?? {})).toEqual(
      expect.arrayContaining([
        "sonarjs/assertions-in-tests",
        "sonarjs/no-skipped-tests",
        "sonarjs/no-empty-collection",
        COMPLEXITY,
      ]),
    );
    expect(appConfig.shapeRules).not.toHaveProperty(LENGTH);
  });
});
