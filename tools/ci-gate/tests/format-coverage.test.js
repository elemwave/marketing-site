import path from "node:path";
import { describe, expect, it } from "vitest";
import { sh } from "./sh.js";

/**
 * What the formatter covers is Prettier's own reading of `.prettierignore`,
 * the root `.gitignore` and `.prettierrc.json`, so these cases ask the
 * installed Prettier itself, from the repository root, as `make format` runs it.
 * `--file-info` reads only the path, so a path need not exist.
 */
const PRETTIER = "projects/marketing/node_modules/.bin/prettier";

// Each case starts Prettier once per path; under the coverage run's load that
// takes longer than the default five seconds.
const PRETTIER_CASE_TIMEOUT_MS = 60_000;

/** Prettier's `--file-info` verdict for each path, keyed by path. */
function fileInfo(paths) {
  const { stdout, stderr, status } = sh(
    `for p in ${paths.map((p) => `'${p}'`).join(" ")}; do ${PRETTIER} --file-info "$p" | tr -d '\\n' || exit 1; echo; done`,
  );
  expect(stderr).toBe("");
  expect(status).toBe(0);
  const verdicts = stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  expect(verdicts).toHaveLength(paths.length);
  return Object.fromEntries(paths.map((p, index) => [p, verdicts[index]]));
}

function expectIgnored(paths) {
  for (const [p, info] of Object.entries(fileInfo(paths))) {
    expect({ path: p, ignored: info.ignored }).toEqual({ path: p, ignored: true });
  }
}

describe("what the formatter covers", { timeout: PRETTIER_CASE_TIMEOUT_MS }, () => {
  it("leaves alone every vendored and generated file the card names", () => {
    expectIgnored([
      "FRAMEWORK.md",
      "AGENTS.md",
      "CLAUDE.md",
      "GEMINI.md",
      "docs/aircury/capabilities/testing.md",
      ".agents/skills/overboards-add-card/SKILL.md",
      ".claude/settings.json",
      "projects/marketing/package-lock.json",
      "infra/package-lock.json",
      "skills-lock.json",
      "projects/marketing/public/documents/certifications/AnexoDirecIQNetES-0405-2026_2026-09-17.pdf",
    ]);
  });

  it("leaves alone the budgets and the four lists the tooling writes", () => {
    expectIgnored([
      "duplication-budgets.json",
      "projects/marketing/eslint-suppressions.json",
      "infra/eslint-suppressions.json",
      "scripts/eslint-suppressions.json",
      "tools/eslint-suppressions.json",
    ]);
  });

  it("formats no workflow, Compose file, Makefile or shell script", () => {
    const paths = [
      ".github/workflows/ci.yml",
      "docker-compose.yml",
      "Makefile",
      "scripts/run-ci-gate.sh",
    ];
    for (const [p, info] of Object.entries(fileInfo(paths))) {
      expect({ path: p, formatted: !info.ignored && info.inferredParser !== null }).toEqual({
        path: p,
        formatted: false,
      });
    }
  });

  // The ignore file keeps other languages out by taking back only the five's
  // extensions, so a type Prettier also reads under a name no list foresaw
  // (HTML as .htm, MJML, YAML by file name) is left alone without being named.
  it("leaves alone a file of another language Prettier reads under an extension or a name no list names", () => {
    // The control first: a path of one of the five beside them is formatted.
    expect(fileInfo(["docs/a.md"])["docs/a.md"].ignored).toBe(false);
    for (const [p, info] of Object.entries(
      fileInfo([
        "docs/a.htm",
        "docs/a.xhtml",
        "docs/a.inc",
        "docs/a.mjml",
        "CITATION.cff",
        ".clang-format",
      ]),
    )) {
      expect({ path: p, formatted: !info.ignored && info.inferredParser !== null }).toEqual({
        path: p,
        formatted: false,
      });
    }
  });

  it("formats a file in every area it covers", () => {
    const paths = [
      "projects/marketing/app/layout.tsx",
      "infra/index.ts",
      "tools/audit-gate/run.js",
      "scripts/lib/duplication-report.mjs",
      "docs/browser-support.md",
      "specs/features/workspace-setup/spec.md",
      "README.md",
      "projects/marketing/app/globals.css",
      "config/security-headers.json",
      ".github/pull_request_template.md",
      ".overboards/red-run.json",
    ];
    for (const [p, info] of Object.entries(fileInfo(paths))) {
      expect({ path: p, ignored: info.ignored, parsed: info.inferredParser !== null }).toEqual({
        path: p,
        ignored: false,
        parsed: true,
      });
    }
    // What makes them the areas the ignore file covers, rather than Prettier
    // covering everything: beside each, at the same depth, a language Prettier
    // also reads (YAML), and JSON with comments, which `*.json` does not match,
    // are left alone.
    for (const sibling of ["sibling.yaml", "sibling.jsonc"]) {
      expectIgnored(paths.map((p) => path.posix.join(path.posix.dirname(p), sibling)));
    }
  });

  // The root .gitignore is the one other source: a Prettier that stopped
  // reading it would format build output and the working change records.
  it("leaves alone the untracked output the root .gitignore names", () => {
    // The control first: a path beside that output is formatted.
    expect(fileInfo(["projects/marketing/app/x.js"])["projects/marketing/app/x.js"].ignored).toBe(
      false,
    );
    expectIgnored([
      "specs/changes/EWM-229/spec.md",
      "projects/marketing/.next/x.js",
      "projects/marketing/out/x.js",
      "projects/marketing/coverage/x.js",
      "projects/marketing/playwright-report/x.js",
      "projects/marketing/test-results/x.js",
    ]);
  });

  it("leaves alone the framework configuration and the CDK output only infra/.gitignore hides", () => {
    expectIgnored([".aircury/framework.config.json", "infra/cdk.out/manifest.json"]);
  });

  // `infra/functions` is deployed as CloudFront Functions code, so its call
  // arguments keep the ES5 layout: no trailing comma after the last one.
  it("leaves trailing commas out of call arguments under infra/functions only", () => {
    const call =
      "deliver(firstArgumentWithALongName, secondArgumentWithALongName, thirdArgumentWithALongName, fourth);\n";
    const layout = (trailing) =>
      "deliver(\n" +
      "  firstArgumentWithALongName,\n" +
      "  secondArgumentWithALongName,\n" +
      "  thirdArgumentWithALongName,\n" +
      `  fourth${trailing}\n` +
      ");\n";
    const formatAt = (file) => {
      const { stdout, stderr, status } = sh(
        `printf '%s' '${call}' | ${PRETTIER} --stdin-filepath '${file}'`,
      );
      return { file, stderr, status, stdout };
    };
    // The control first: elsewhere in infra/, the call keeps Prettier's default trailing comma.
    expect(formatAt("infra/fixture.js")).toEqual({
      file: "infra/fixture.js",
      stderr: "",
      status: 0,
      stdout: layout(","),
    });
    expect(formatAt("infra/functions/fixture.js")).toEqual({
      file: "infra/functions/fixture.js",
      stderr: "",
      status: 0,
      stdout: layout(""),
    });
  });

  it("finds the root configuration from every workspace", () => {
    for (const file of [
      "projects/marketing/app/layout.tsx",
      "infra/index.ts",
      "tools/audit-gate/run.js",
    ]) {
      const { stdout, status } = sh(`${PRETTIER} --find-config-path '${file}'`);
      expect({ file, status, config: stdout.trim() }).toEqual({
        file,
        status: 0,
        config: ".prettierrc.json",
      });
    }
  });
});
