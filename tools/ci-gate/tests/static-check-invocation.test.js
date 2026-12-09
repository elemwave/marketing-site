import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, executableLines, readRepoFile } from "./sh.js";

/**
 * The gate's stages, the three static checks (make lint-shell, make
 * lint-workflows, make lint-editorconfig) among them, must judge the same tree
 * wherever they run from. The Node image has no `make`, so these read the
 * Makefile and the wrappers as text, as container-identity.test.js does, and
 * run copies of the wrappers behind stubs.
 */
describe("every gate stage reads the whole tree, whatever the outer make was given", () => {
  // `make ci`, `make cheap-tier` and `make ci-stage` start each stage in a make
  // of their own (MAKELEVEL above 0), which a FILES or PATHS given to the outer
  // make reaches from its command line or its environment alike. CHECK_FILES is
  // what the three static checks read, and a make started by hand sets it from
  // FILES, so an outer make's own CHECK_FILES must not narrow them either.
  it("empties FILES, PATHS and CHECK_FILES in a make another make started, before any line reads them", () => {
    const lines = executableLines(readRepoFile("Makefile"));
    const guard = lines.indexOf("ifneq ($(MAKELEVEL),0)");
    const firstReader = lines.findIndex((line) =>
      /\$\((?:(?:origin|value) )?(?:FILES|PATHS|CHECK_FILES)\)/.test(line),
    );

    expect(guard).toBeGreaterThanOrEqual(0);
    expect(lines.slice(guard + 1, guard + 5)).toEqual([
      "override FILES :=",
      "override PATHS :=",
      "override CHECK_FILES :=",
      "endif",
    ]);
    expect(firstReader).toBeGreaterThan(guard);
  });
});

describe("the static checks read the whole tree unless a person narrows them", () => {
  // The guard above empties FILES in the gate's own make, so this line only
  // tells a FILES typed on make's command line from one left in the
  // environment, which narrows none of the three checks.
  it("narrows only on a FILES given on the command line of a make started by hand", () => {
    const lines = executableLines(readRepoFile("Makefile")).filter((line) =>
      line.startsWith("lint-shell lint-workflows lint-editorconfig: export CHECK_FILES"),
    );

    expect(lines).toEqual([
      "lint-shell lint-workflows lint-editorconfig: export CHECK_FILES := $(if $(filter command line,$(origin FILES)),$(value FILES))",
    ]);
  });

  // actionlint reads .github/actionlint.yaml, and finds .github/actionlint.yml
  // itself, and a config file can ignore any finding for the whole repository.
  it("runs actionlint with no configuration file from the tree", () => {
    const script = executableLines(readRepoFile("scripts/check-workflows.sh")).join("\n");

    expect(script).toContain('actionlint -config-file /dev/null -- "$@"');
    expect(script).not.toMatch(/actionlint\.ya?ml/);
  });
});

// The setting lines of .editorconfig, comments and blank lines aside, stated
// literally so that a new section or setting has to change this list too.
const EDITOR_CONVENTIONS = [
  "root = true",
  "[*]",
  "charset = utf-8",
  "end_of_line = lf",
  "insert_final_newline = true",
  "trim_trailing_whitespace = true",
  "indent_style = space",
  "indent_size = 2",
  "[*.sh]",
  "indent_size = 4",
  "[{Makefile,.gitmodules}]",
  "indent_style = tab",
  "[*.md]",
  "trim_trailing_whitespace = false",
];

const prettier = createRequire(path.join(ROOT, "projects/marketing/package.json"))("prettier");

/**
 * The options the formatter takes for a file, read by the formatter's own
 * .editorconfig reader. `alone` points it at an empty configuration, so only
 * what .editorconfig says comes back; otherwise it reads the repository's own
 * .prettierrc.json, as `make format-check` does.
 */
async function formatterOptions(file, { alone = false } = {}) {
  let config;
  if (alone) {
    config = path.join(mkdtempSync(path.join(tmpdir(), "prettier-empty-")), ".prettierrc.json");
    writeFileSync(config, "{}\n");
  }
  return prettier.resolveConfig(path.join(ROOT, file), { editorconfig: true, config });
}

describe("the repository's editor conventions", () => {
  it("are stated in a root .editorconfig", () => {
    expect(existsSync(path.join(ROOT, ".editorconfig"))).toBe(true);
  });

  it("state the conventions every file follows, and only the three departures from them", () => {
    const settings = executableLines(readRepoFile(".editorconfig")).filter((line) => line.trim());

    expect(settings).toEqual(EDITOR_CONVENTIONS);
  });

  it("give each departure its reason beside it", () => {
    const lines = readRepoFile(".editorconfig").split("\n");
    const departures = lines
      .map((line, index) => [line, lines[index + 1] ?? ""])
      .filter(([line]) => line.startsWith("[") && line !== "[*]");

    expect(departures).toHaveLength(3);
    for (const [, next] of departures) expect(next).toMatch(/^# \S/);
  });

  it("indent the Makefile and .gitmodules with tabs", async () => {
    for (const file of ["Makefile", ".gitmodules"]) {
      expect(await formatterOptions(file, { alone: true })).toMatchObject({ useTabs: true });
    }
  });

  it("indent shell scripts four spaces wide", async () => {
    expect(await formatterOptions("scripts/check-editorconfig.sh", { alone: true })).toMatchObject({
      useTabs: false,
      tabWidth: 4,
    });
  });

  it("state no maximum line length", async () => {
    for (const file of ["README.md", "projects/marketing/app/layout.tsx", "Makefile"]) {
      const options = await formatterOptions(file, { alone: true });

      expect(options).toMatchObject({ endOfLine: "lf" });
      expect(options).not.toHaveProperty("printWidth");
    }
  });

  // Prettier reads .editorconfig and lets .prettierrc.json win over it: what it
  // resolves for the files it formats must be what it uses without the file (its
  // own defaults, and printWidth 100), so the file changes no layout.
  it("agree with the formatter", async () => {
    expect(await prettier.resolveConfigFile(path.join(ROOT, "README.md"))).toBe(
      path.join(ROOT, ".prettierrc.json"),
    );
    for (const file of ["projects/marketing/app/layout.tsx", "README.md"]) {
      expect(await formatterOptions(file)).toMatchObject({
        useTabs: false,
        tabWidth: 2,
        endOfLine: "lf",
        printWidth: 100,
      });
    }
  });
});

// Each exclusion, and the file or directory its reason opens with.
const EXCLUSIONS = [
  ["^FRAMEWORK\\.md$", "FRAMEWORK.md"],
  ["^AGENTS\\.md$", "AGENTS.md"],
  ["^CLAUDE\\.md$", "CLAUDE.md"],
  ["^docs/aircury/", "docs/aircury/"],
  ["^skills-lock\\.json$", "skills-lock.json"],
  ["^\\.aircury/", ".aircury/"],
  ["^\\.agents/", ".agents/"],
  ["^\\.claude/", ".claude/"],
  ["^projects/marketing/package-lock\\.json$", "projects/marketing/package-lock.json"],
  ["^infra/package-lock\\.json$", "infra/package-lock.json"],
  ["(^|/)eslint-suppressions\\.json$", "eslint-suppressions.json"],
  ["^projects/marketing/public/", "projects/marketing/public/"],
];

function checkerConfiguration() {
  return JSON.parse(readRepoFile(".editorconfig-checker.json"));
}

describe("the editor conventions checker's configuration", () => {
  it("is a root .editorconfig-checker.json", () => {
    expect(existsSync(path.join(ROOT, ".editorconfig-checker.json"))).toBe(true);
  });

  it("pins version v4.0.2", () => {
    expect(checkerConfiguration().Version).toBe("v4.0.2");
  });

  it("disables only the indentation width, with its reason in the $comment_disable array placed before Disable", () => {
    const configuration = checkerConfiguration();
    const keys = Object.keys(configuration);

    expect(configuration.Disable).toEqual({ IndentSize: true });
    expect(keys.indexOf("$comment_disable")).toBe(keys.indexOf("Disable") - 1);
    expect(configuration.$comment_disable.join(" ")).toContain("37 findings");
  });

  it("turns off the checker's built-in default exclusions, with its reason in the $comment_defaults array placed before IgnoreDefaults", () => {
    const configuration = checkerConfiguration();
    const keys = Object.keys(configuration);

    expect(configuration.IgnoreDefaults).toBe(true);
    expect(keys.indexOf("$comment_defaults")).toBe(keys.indexOf("IgnoreDefaults") - 1);
    expect(configuration.$comment_defaults.join(" ")).toContain("built-in");
  });

  it("excludes exactly the generated and vendored files, each named with a reason in the $comment_exclude array placed before Exclude", () => {
    const configuration = checkerConfiguration();
    const keys = Object.keys(configuration);

    expect(configuration.Exclude).toEqual(EXCLUSIONS.map(([pattern]) => pattern));
    expect(keys.indexOf("$comment_exclude")).toBe(keys.indexOf("Exclude") - 1);
    expect(configuration.$comment_exclude).toHaveLength(EXCLUSIONS.length);
    EXCLUSIONS.forEach(([, name], index) => {
      const reason = configuration.$comment_exclude[index];

      expect(reason.startsWith(`${name} — `)).toBe(true);
      expect(reason.length).toBeGreaterThan(`${name} — `.length);
    });
    expect(JSON.stringify(configuration)).not.toContain("GEMINI");
  });
});

/** The `tools` stage of the root Dockerfile, from its FROM line to the next. */
function toolsStage() {
  const lines = readRepoFile("Dockerfile").split("\n");
  const start = lines.findIndex((line) => /^FROM\s.*\sAS tools$/.test(line));
  const end = lines.findIndex((line, index) => index > start && /^FROM\s/.test(line));
  return executableLines(lines.slice(start, end).join("\n")).join("\n");
}

describe("the checker in the tools image", () => {
  it("records one exact version with a checksum for each architecture", () => {
    const stage = toolsStage();

    expect(stage).toMatch(/^ARG EDITORCONFIG_CHECKER_VERSION=4\.0\.2$/m);
    expect(stage).toMatch(/^ARG EDITORCONFIG_CHECKER_SHA256_AMD64=[0-9a-f]{64}$/m);
    expect(stage).toMatch(/^ARG EDITORCONFIG_CHECKER_SHA256_ARM64=[0-9a-f]{64}$/m);
  });

  it("fails the build on a checksum or version that differs", () => {
    const stage = toolsStage();

    expect(stage).toMatch(/sha256sum -c [^\n]*\\\n\s*\|\| fail "/);
    expect(stage).toMatch(
      /\[ "\$\(editorconfig-checker -version\)" = "v\$\{EDITORCONFIG_CHECKER_VERSION\}" \] \\\n\s*\|\| fail "/,
    );
  });

  it("gives up after three attempts", () => {
    expect(toolsStage()).toContain('[ "$attempt" -lt 3 ] || fail "');
  });

  it("fetches from the release download address, never the API", () => {
    const stage = toolsStage();

    expect(stage).toContain(
      "https://github.com/editorconfig-checker/editorconfig-checker/releases/download/v${EDITORCONFIG_CHECKER_VERSION}/",
    );
    expect(stage).not.toContain("api.github.com");
  });
});

/*
 * Runs a copy of a static check and the shared library in a scratch repository
 * behind stubs, since the Node image has no git and no tools image. The stub
 * `git` answers the repository root and the tracked files; the stub `docker`
 * logs each call, answers a build with 0 and, for a run of the tools service,
 * ends with STUB_RUN_STATUS when that is set or else runs the command locally,
 * where a stub `editorconfig-checker` prints STUB_CHECKER_OUTPUT and ends with
 * STUB_CHECKER_STATUS.
 */
const STUBS = {
  git: `#!/bin/sh
case "$1" in
    rev-parse) printf '%s\\n' "$STUB_ROOT" ;;
    ls-files) for file in $STUB_TRACKED; do printf '%s\\0' "$file"; done ;;
    *) exit 1 ;;
esac
`,
  docker: `#!/bin/sh
printf '%s\\n' "$*" >>"$STUB_LOG"
case " $* " in
    *" build tools "*) exit 0 ;;
esac
while [ "$#" -gt 0 ] && [ "$1" != tools ]; do shift; done
shift
[ -z "\${STUB_RUN_STATUS:-}" ] || exit "$STUB_RUN_STATUS"
exec "$@"
`,
  "editorconfig-checker": `#!/bin/sh
printf '%s' "$STUB_CHECKER_OUTPUT"
exit "\${STUB_CHECKER_STATUS:-0}"
`,
};

function runCheck({
  script = "scripts/check-editorconfig.sh",
  args = [],
  files = { "a.txt": "a\n", "notes.md": "notes\n" },
  links = {},
  tracked = Object.keys({ ...files, ...links }).join(" "),
  env = {},
} = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "static-check-"));
  const repo = path.join(dir, "repo");
  const bin = path.join(dir, "bin");
  const log = path.join(dir, "docker.log");
  mkdirSync(path.join(repo, "scripts/lib"), { recursive: true });
  mkdirSync(bin);
  for (const file of [script, "scripts/lib/static-check.sh"]) {
    copyFileSync(path.join(ROOT, file), path.join(repo, file));
  }
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), content);
  }
  for (const [link, target] of Object.entries(links)) symlinkSync(target, path.join(repo, link));
  for (const [name, body] of Object.entries(STUBS)) {
    writeFileSync(path.join(bin, name), body);
    chmodSync(path.join(bin, name), 0o755);
  }
  const result = spawnSync("sh", [script, ...args], {
    cwd: repo,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      CHECK_FILES: "",
      STUB_ROOT: repo,
      STUB_TRACKED: tracked,
      STUB_LOG: log,
      ...env,
    },
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    docker: existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : [],
  };
}

describe("the editor conventions check", () => {
  it("is scripts/check-editorconfig.sh", () => {
    expect(existsSync(path.join(ROOT, "scripts/check-editorconfig.sh"))).toBe(true);
  });

  it("exits 0 and says how many files it handed to the checker, not how many it read, when the checker finds nothing", () => {
    const run = runCheck({ links: { "link.txt": "a.txt" } });

    expect(run.status).toBe(0);
    expect(run.stdout).toContain(
      "Editor conventions: 2 file(s) handed to the checker, no finding.",
    );
  });

  it("exits 1 and prints the findings and the exclusion hint when the checker ends with its verdict line", () => {
    const run = runCheck({
      env: {
        STUB_CHECKER_OUTPUT: "a.txt:\n\t1: Trailing whitespace\n\n1 errors found\n",
        STUB_CHECKER_STATUS: "1",
      },
    });

    expect(run.status).toBe(1);
    expect(run.stdout).toContain("a.txt:\n\t1: Trailing whitespace");
    expect(run.stderr).toContain(
      "Editor conventions: fix the findings above. A generated or vendored file is answered by a named exclusion with its reason in .editorconfig-checker.json, never by a suppression.",
    );
  });

  it("exits 2 saying nothing was verified when the checker fails with no verdict line", () => {
    const run = runCheck({
      env: { STUB_CHECKER_OUTPUT: "cannot read the configuration\n", STUB_CHECKER_STATUS: "1" },
    });

    expect(run.status).toBe(2);
    expect(run.stderr).toMatch(/^Editor conventions: .*, so nothing was verified\.$/m);
  });

  it("exits 2 before any image build when a name beginning with a dash arrives as an argument or in CHECK_FILES", () => {
    for (const run of [
      runCheck({ args: ["-x"] }),
      runCheck({ env: { CHECK_FILES: "a.txt -x" } }),
    ]) {
      expect(run.status).toBe(2);
      expect(run.stderr).toContain(
        "Editor conventions: a named path begins with a dash and would be read as an option, so nothing was verified.",
      );
      expect(run.docker).toEqual([]);
    }
  });

  it("exits 2 refusing to pass vacuously when no tracked file is left", () => {
    const run = runCheck({ tracked: "" });

    expect(run.status).toBe(2);
    expect(run.stderr).toContain("Refusing to pass vacuously");
    expect(run.docker).toEqual([]);
  });

  it("leaves the shell analysis and the workflow lint printing their own sentence on a finding", () => {
    const sentence =
      "fix the findings above. A deliberate shell choice is excused by one `# shellcheck disable=SCnnnn` directive naming the one rule, directly above the line it excuses, with its reason on the same line.";
    for (const [script, file, name] of [
      ["scripts/check-shell-scripts.sh", "run.sh", "Shell script analysis"],
      ["scripts/check-workflows.sh", ".github/workflows/ci.yml", "Workflow lint"],
    ]) {
      const run = runCheck({ script, files: { [file]: "x\n" }, env: { STUB_RUN_STATUS: "41" } });

      expect(run.status).toBe(1);
      expect(run.stderr).toContain(`${name}: ${sentence}\n`);
    }
  });
});
