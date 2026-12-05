import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import vitestConfig from "../../../projects/marketing/vitest.config.mjs";
import { ROOT, executableLines, makefileRecipe, readRepoFile } from "./sh.js";

/**
 * The coverage rule lives in the coverage tools' own settings: every measured
 * source file needs a covered line unless an exemption entry names it. These
 * cases pin that configuration; the tools' own per-file failures are their
 * behaviour, not re-tested here.
 */

const appCoverage = vitestConfig.test.coverage;
const PRODUCT_CODE = "{app,components,lib}/**";
const AGGREGATES = ["lines", "statements", "functions", "branches"];

const requireFromApp = createRequire(path.join(ROOT, "projects/marketing/package.json"));
const infraConfig = requireFromApp(path.join(ROOT, "infra/jest.config.js"));
const ts = requireFromApp("typescript");

describe("the app coverage rule", () => {
  it("lets the app coverage run measure files outside the project root", () => {
    expect(appCoverage.allowExternal).toBe(true);
  });

  it("measures the product, site scripts, tools and root scripts in the app coverage run", () => {
    expect(appCoverage.include).toEqual([
      "app/**/*.{ts,tsx}",
      "components/**/*.{ts,tsx}",
      "lib/**/*.{ts,tsx}",
      "scripts/**/*.{js,mjs}",
      "../../tools/**/*.{js,mjs}",
      "../../scripts/**/*.{js,mjs}",
    ]);
  });

  it("requires a covered line in every measured file of the app coverage run", () => {
    const { perFile } = appCoverage.thresholds;
    expect(typeof perFile).toBe("object");
    expect(perFile.lines).toBeGreaterThan(0);
    expect(perFile.lines).toBeLessThanOrEqual(0.01);
  });

  it("holds the product aggregate thresholds under their own glob key", () => {
    const recorded = JSON.parse(readRepoFile("config/coverage-thresholds.json"));
    const { thresholds } = appCoverage;
    for (const measure of AGGREGATES) {
      expect(thresholds[PRODUCT_CODE]?.[measure]).toBe(recorded[`${measure}Percent`]);
      expect(thresholds[measure]).toBeUndefined();
    }
  });
});

describe("the infrastructure coverage rule", () => {
  it("collects infrastructure coverage from every infra source", () => {
    expect(infraConfig.roots).toEqual(["<rootDir>"]);
    const sources = infraConfig.collectCoverageFrom ?? [];
    expect(sources.length).toBeGreaterThan(0);
    expect(sources[0]).toMatch(/\{ts,js\}$/);
  });

  it("requires a covered line in every infrastructure file", () => {
    const keys = Object.keys(infraConfig.coverageThreshold ?? {});
    expect(keys).not.toContain("global");
    expect(keys).toHaveLength(1);
    const { lines } = infraConfig.coverageThreshold[keys[0]];
    expect(lines).toBeGreaterThan(0);
    expect(lines).toBeLessThanOrEqual(0.01);
  });

  it("leaves a narrowed infrastructure run without coverage", () => {
    // `make` is not in the image this suite runs in, so the recipe is read, not expanded.
    const jestLines = executableLines(makefileRecipe("test-infrastructure").join("\n")).filter(
      (line) => line.includes("npx jest"),
    );
    expect(jestLines).toHaveLength(1);
    expect(jestLines[0]).toMatch(/npx jest \$\(if \$\(PATHS\),\s*\$\(PATHS\),\s*--coverage\s*\)/);
  });
});

/** Each configuration's own patterns: tests, declarations and build output, not exemptions. */
const STANDARD_PATTERNS = {
  "projects/marketing/vitest.config.mjs": [
    "**/*.test.{ts,tsx,js,mjs}",
    "**/*.d.ts",
    "../../tools/**/tests/**",
  ],
  "infra/jest.config.js": [
    "**/*.{ts,js}",
    "!**/node_modules/**",
    "!test/**",
    "!cdk.out/**",
    "!coverage/**",
    "!jest.config.js",
    "!**/*.d.ts",
  ],
};

/** A comment's own text: its delimiters and any leading asterisks of a block's lines removed. */
function commentText(source, range) {
  return source
    .slice(range.pos, range.end)
    .replace(/^\/\/|^\/\*+|\*+\/$/g, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*?\s?/, "").trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * The opening words of the comment run directly above each exemption entry, or '' where
 * none is. The file is read with the TypeScript parser, so any comment style counts.
 */
function exemptionMarks(file, entries) {
  const source = readRepoFile(file);
  const parsed = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const lineOf = (pos) => parsed.getLineAndCharacterOfPosition(pos).line;
  const marks = new Map();
  const visit = (node) => {
    if (ts.isStringLiteral(node) && ts.isArrayLiteralExpression(node.parent)) {
      const ranges = ts.getLeadingCommentRanges(source, node.getFullStart()) ?? [];
      // Walk up the run of comments that touch each other and the entry.
      let first = ranges.length;
      let below = node.getStart();
      while (first > 0 && lineOf(below) - lineOf(ranges[first - 1].end) <= 1) {
        first -= 1;
        below = ranges[first].pos;
      }
      const text = first < ranges.length ? commentText(source, ranges[first]) : "";
      marks.set(node.text, [...(marks.get(node.text) ?? []), text]);
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed);
  return entries
    .filter((entry) => !STANDARD_PATTERNS[file].includes(entry))
    .map((entry) => [entry, (marks.get(entry) ?? [""]).join(" | ")]);
}

describe("the coverage record", () => {
  it("lists every coverage exemption with a reason and a mark", () => {
    expect(Array.isArray(appCoverage.exclude)).toBe(true);
    expect(Array.isArray(infraConfig.collectCoverageFrom)).toBe(true);
    const marks = [
      ...exemptionMarks("projects/marketing/vitest.config.mjs", appCoverage.exclude),
      ...exemptionMarks("infra/jest.config.js", infraConfig.collectCoverageFrom),
    ];
    for (const [entry, mark] of marks) {
      expect(mark, entry).toMatch(/^(exempt|owed): \S/);
    }
  });

  it("keeps no files-share threshold or gate", () => {
    const recorded = JSON.parse(readRepoFile("config/coverage-thresholds.json"));
    expect(recorded.filesPercent).toBeUndefined();
    expect(recorded.measured?.files).toBeUndefined();
    expect(existsSync(path.join(ROOT, "tools/coverage-files-gate"))).toBe(false);
  });

  it("keeps the coverage option in the app coverage script", () => {
    const { scripts } = JSON.parse(readRepoFile("projects/marketing/package.json"));
    expect(scripts["test:coverage"]).toBe("vitest run --coverage");
  });
});
