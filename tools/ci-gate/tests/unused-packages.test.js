import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ROOT, executableLines, readRepoFile, shAsync } from "./sh.js";

/**
 * Time allowance, in milliseconds, for one knip run over a one-file sandbox.
 * Alone it takes about a second; the full gate runs the suites side by side,
 * so the allowance stays well above that, and finite, so a hung run still fails.
 */
const KNIP_TIMEOUT_MS = 60_000;

/** The knip the app workspace's lock file installs: the one `make lint` runs. */
const KNIP = path.join(ROOT, "projects/marketing/node_modules/.bin/knip");

/** The flags `make lint` runs knip with, over each manifest. */
const KNIP_FLAGS = "--dependencies --treat-config-hints-as-errors";

/**
 * The configuration file knip reads for each workspace it runs over: knip reads
 * the one in its working directory, which is that workspace's own directory.
 */
const KNIP_CONFIGS = ["projects/marketing/knip.jsonc", "infra/knip.jsonc"];

/** The app's TypeScript: it parses JSONC, comments included, as knip's configuration is written. */
const ts = createRequire(path.join(ROOT, "projects/marketing/package.json"))("typescript");

/** The executable recipe lines of one Makefile target. */
function recipe(target) {
  const lines = readRepoFile("Makefile").split("\n");
  const start = lines.findIndex((line) => line.startsWith(`${target}:`));
  expect(start).toBeGreaterThanOrEqual(0);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith("\t")) break;
    body.push(line);
  }
  return executableLines(body.join("\n"));
}

/** The text of a comment with its delimiters removed. */
function commentText(text, range) {
  return text
    .slice(range.pos, range.end)
    .replace(/^\/\/|^\/\*|\*\/$/g, "")
    .trim();
}

/**
 * The packages a knip configuration excuses without a comment giving the reason:
 * a comment on the lines above the package, or after it on its own line. Read as
 * JSONC, so a comment belongs to the package it sits against, wherever the
 * packages are laid out.
 */
function unreasonedExcuses(text) {
  const { config, error } = ts.parseConfigFileTextToJson("knip.jsonc", text);
  if (error)
    throw new Error(
      `knip.jsonc does not parse: ${ts.flattenDiagnosticMessageText(error.messageText, " ")}`,
    );
  expect(config).toBeTypeOf("object");
  const root = ts.parseJsonText("knip.jsonc", text).statements[0].expression;
  const excused = root.properties.find((property) => property.name.text === "ignoreDependencies");
  if (!excused) return [];
  return excused.initializer.elements
    .filter((element) => {
      const afterComma = element.end + /^[ \t]*,?/.exec(text.slice(element.end))[0].length;
      const comments = [
        ...(ts.getLeadingCommentRanges(text, element.pos) ?? []),
        ...(ts.getTrailingCommentRanges(text, afterComma) ?? []),
      ];
      return !comments.some((range) => commentText(text, range) !== "");
    })
    .map((element) => element.text);
}

let sandboxes = [];

/** A disposable package directory holding `files`, named by path. */
function sandbox(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "unused-packages-"));
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), text);
  }
  sandboxes.push(dir);
  return dir;
}

function manifest(fields) {
  return JSON.stringify({ name: "sandbox", version: "0.0.0", main: "index.js", ...fields });
}

afterEach(() => {
  for (const dir of sandboxes) rmSync(dir, { recursive: true, force: true });
  sandboxes = [];
});

describe("unused packages in the manifests", () => {
  it("runs knip's dependency checks over both manifests in make lint, after the workspace install guard", () => {
    const body = recipe("lint");
    const guard = body.indexOf(
      "\t$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing infra'",
    );
    const app = body.indexOf(
      `\t$(repo-run) 'cd projects/marketing && node_modules/.bin/knip ${KNIP_FLAGS}'`,
    );
    const infra = body.indexOf(
      `\t$(repo-run) 'cd infra && ../projects/marketing/node_modules/.bin/knip ${KNIP_FLAGS}'`,
    );
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(app).toBeGreaterThan(guard);
    expect(infra).toBeGreaterThan(guard);
  });

  it("declares knip at an exact version, so the lint runs the release the lock file records", () => {
    const { devDependencies } = JSON.parse(readRepoFile("projects/marketing/package.json"));
    expect(devDependencies.knip).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it(
    "fails on a declared package nothing references, naming the package and the manifest",
    async () => {
      const dir = sandbox({
        "package.json": manifest({ dependencies: { "left-pad": "1.3.0" } }),
        "index.js": "module.exports = 1;\n",
      });
      const { status, stdout } = await shAsync(`${KNIP} ${KNIP_FLAGS}`, {
        cwd: dir,
        timeout: KNIP_TIMEOUT_MS,
      });
      expect(status).not.toBe(0);
      expect(stdout).toMatch(/Unused dependencies/);
      expect(stdout).toMatch(/left-pad\s+package\.json/);
    },
    KNIP_TIMEOUT_MS,
  );

  it(
    "fails on an excuse that no longer matches any package, naming it",
    async () => {
      const dir = sandbox({
        "package.json": manifest({}),
        "index.js": "module.exports = 1;\n",
        "knip.jsonc":
          '{\n  // Excused for a reason that no longer holds.\n  "ignoreDependencies": ["left-pad"]\n}\n',
      });
      const { status, stdout, stderr } = await shAsync(`${KNIP} ${KNIP_FLAGS}`, {
        cwd: dir,
        timeout: KNIP_TIMEOUT_MS,
      });
      expect(status).not.toBe(0);
      // knip prints its configuration hints on stderr, its findings on stdout.
      expect(`${stdout}${stderr}`).toMatch(/left-pad\s+Remove from knip\.jsonc/);
    },
    KNIP_TIMEOUT_MS,
  );

  it("gives each workspace knip runs over a configuration file of its own, where its excuses go", () => {
    const workspaces = recipe("lint")
      .map((line) => /cd (\S+) && \S*knip /.exec(line)?.[1])
      .filter(Boolean);
    expect(workspaces).toEqual(["projects/marketing", "infra"]);
    for (const workspace of workspaces) {
      expect(
        existsSync(path.join(ROOT, workspace, "knip.jsonc")),
        `${workspace}/knip.jsonc is missing`,
      ).toBe(true);
    }
  });

  describe("the reason beside each excused package", () => {
    it.each(KNIP_CONFIGS)("is given for every package %s excuses", (file) => {
      expect(unreasonedExcuses(readRepoFile(file))).toEqual([]);
    });

    it("is a comment on the lines above the package", () => {
      const text =
        '{ "ignoreDependencies": [\n  // Loaded by a script.\n  "yaml",\n  /* Run by a recipe. */\n  "jscpd"\n] }';
      expect(unreasonedExcuses(text)).toEqual([]);
    });

    it("may be a comment after the package on its own line", () => {
      const text =
        '{ "ignoreDependencies": [\n  "yaml", // Loaded by a script.\n  "jscpd" // Run by a recipe.\n] }';
      expect(unreasonedExcuses(text)).toEqual([]);
    });

    it("is refused when a package has none, or only an empty comment", () => {
      const text =
        '{ "ignoreDependencies": [\n  // Loaded by a script.\n  "yaml",\n  "jscpd",\n  //\n  "globals"\n] }';
      expect(unreasonedExcuses(text)).toEqual(["jscpd", "globals"]);
    });

    it("is not shared by a second package on the same line", () => {
      const text =
        '{ "ignoreDependencies": [\n  // Loaded by a script.\n  "yaml", "react-dom"\n] }';
      expect(unreasonedExcuses(text)).toEqual(["react-dom"]);
    });

    it("asks nothing of a configuration that excuses no package", () => {
      expect(unreasonedExcuses('{ "ignoreDependencies": [] }')).toEqual([]);
      expect(unreasonedExcuses("{}")).toEqual([]);
    });

    it("is not read from a file that does not parse", () => {
      expect(() => unreasonedExcuses('{ "ignoreDependencies": [ "yaml" ')).toThrow(
        /does not parse/,
      );
    });
  });
});
