import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ROOT, readRepoFile, shAsync } from "./sh.js";

/**
 * Time allowance, in milliseconds, for a test that runs `eslint` over `tools/`,
 * once or twice. Alone a run takes about a second, but the full gate runs the
 * app and infrastructure suites side by side, and under that load these tests
 * have exceeded vitest's 5 s default. Finite, so a hung lint still fails the test.
 */
const LINT_TIMEOUT_MS = 90_000;

/**
 * Whether `pid` is a live process. A process killed whose parent never reaps it stays
 * a zombie (state `Z`, as when an orphan is handed to a container's PID 1 that does
 * not wait): it holds no pipe and runs nothing, so it does not count as alive.
 */
function isAlive(pid) {
  try {
    process.kill(pid, 0);
  } catch {
    return false;
  }
  try {
    return !/^\d+ \(.*\) Z/.test(readFileSync(`/proc/${pid}/stat`, "utf8"));
  } catch {
    return true;
  }
}

/** Run the tools/ lint from `cwd` as `make lint` does, bounded by the allowance; `args` replaces its target. */
function lintTools(cwd, args = "tools") {
  return shAsync(
    `npx eslint --config tools/eslint.config.mjs --suppressions-location tools/eslint-suppressions.json ${args}`,
    {
      cwd,
      timeout: LINT_TIMEOUT_MS,
    },
  );
}

/** The recipe lines of one Makefile target: the tab-indented lines after its rule line. */
function recipe(target) {
  const lines = readRepoFile("Makefile").split("\n");
  const start = lines.findIndex((line) => line.startsWith(`${target}:`));
  expect(start).toBeGreaterThanOrEqual(0);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith("\t")) break;
    body.push(line);
  }
  return body;
}

/**
 * `make lint`'s own `tools/` line reaches `tools/eslint.config.mjs`'s
 * imports (`@eslint/js`, `globals`) only because it runs from `/`, where
 * the app service's `/tools` mount sits beside a second, read-only mount
 * of the app's `node_modules` volume at `/node_modules`. Neither mount
 * lies inside the `projects/marketing` bind mount, so Docker creates no
 * mountpoint on the host. Reproduce that layout — `tools/` beside
 * `node_modules` under one parent — in a disposable sandbox: a real
 * `tools/` directory holding a copy of the config and a symlink per real
 * `tools/` entry, rather than depending on Docker Compose or the
 * checkout's own sibling-directory layout, so the
 * config's real resolution and rule behaviour can be exercised directly.
 * A symlinked config file would resolve its imports against its link
 * target's own ancestry, not the sandbox's, which is why the config
 * itself is copied rather than linked.
 */
let sandboxes = [];
function nestedSandbox({ configOnly = false } = {}) {
  const app = mkdtempSync(path.join(tmpdir(), "lint-tools-app-"));
  symlinkSync(path.join(ROOT, "projects/marketing/node_modules"), path.join(app, "node_modules"));
  const tools = path.join(app, "tools");
  mkdirSync(tools);
  copyFileSync(path.join(ROOT, "tools/eslint.config.mjs"), path.join(tools, "eslint.config.mjs"));
  copyFileSync(
    path.join(ROOT, "tools/eslint-suppressions.json"),
    path.join(tools, "eslint-suppressions.json"),
  );
  const entries = configOnly
    ? []
    : ["audit-gate", "ci-gate", "deploy-gate", "inline-script-hashes"];
  for (const entry of entries) {
    symlinkSync(path.join(ROOT, "tools", entry), path.join(tools, entry));
  }
  sandboxes.push(app);
  return app;
}

afterEach(() => {
  for (const app of sandboxes) rmSync(app, { recursive: true, force: true });
  sandboxes = [];
});

describe("tools/ lint coverage", () => {
  it(
    "runs tools/eslint.config.mjs over tools/, laid out as make lint lays it out, and reports no problem",
    async () => {
      const app = nestedSandbox();

      const { stdout, status } = await lintTools(app);

      expect(status, `lint:tools failed:\n${stdout}`).toBe(0);
      expect(stdout).not.toMatch(/\berror\b|\bwarning\b/i);
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "fails and names the file when a file under tools/ violates a rule the recommended set catches",
    async () => {
      const app = nestedSandbox();
      writeFileSync(path.join(app, "tools", "probe.js"), "const unused = 1;\n");

      const { stdout, status } = await lintTools(app);

      expect(status).not.toBe(0);
      expect(stdout).toMatch(/probe\.js/);
      expect(stdout).toMatch(/no-unused-vars/);
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "exits clean when tools/ holds only its own config",
    async () => {
      const app = nestedSandbox({ configOnly: true });
      expect(readdirSync(path.join(app, "tools"))).toEqual([
        "eslint-suppressions.json",
        "eslint.config.mjs",
      ]);

      const { stdout, status } = await lintTools(app);

      expect(status, `lint:tools failed:\n${stdout}`).toBe(0);
      expect(stdout).not.toMatch(/\berror\b|\bwarning\b/i);
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "holds tools/ to the same two suppression settings as the app and applies no promise rule there",
    async () => {
      const app = nestedSandbox();

      const { stdout, status } = await lintTools(
        app,
        "--print-config tools/ci-gate/tests/lint-tools.test.js",
      );

      expect(status, stdout).toBe(0);
      const config = JSON.parse(stdout);
      const severity = (entry) => (Array.isArray(entry) ? entry[0] : entry);
      expect(config.linterOptions.reportUnusedDisableDirectives).toBe(2);
      const description = config.rules["@eslint-community/eslint-comments/require-description"];
      expect(severity(description)).toBe(2);
      expect(description[1]?.ignore).toEqual([
        "eslint-enable",
        "eslint-env",
        "exported",
        "global",
        "globals",
      ]);
      expect(Object.keys(config.rules)).not.toContain("@typescript-eslint/no-floating-promises");
      expect(Object.keys(config.rules)).not.toContain("@typescript-eslint/no-misused-promises");
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "writes the length limit of 800 and the complexity limit of 15 in the area's configuration, the length limit off for its test path",
    async () => {
      const app = nestedSandbox({ configOnly: true });
      mkdirSync(path.join(app, "tools", "tests"));
      writeFileSync(path.join(app, "tools", "probe.js"), "export const probe = 1;\n");
      writeFileSync(path.join(app, "tools", "tests", "probe.js"), "export const probe = 1;\n");
      const level = (entry) => (Array.isArray(entry) ? entry[0] : entry);

      const source = await lintTools(app, "--print-config tools/probe.js");
      const test = await lintTools(app, "--print-config tools/tests/probe.js");

      expect(source.status, source.stdout).toBe(0);
      expect(test.status, test.stdout).toBe(0);
      const sourceRules = JSON.parse(source.stdout).rules;
      expect(sourceRules["max-lines"]).toEqual([2, { max: 800 }]);
      expect(sourceRules["sonarjs/cognitive-complexity"]).toEqual([2, 15]);
      const testRules = JSON.parse(test.stdout).rules;
      expect(level(testRules["max-lines"])).toBe(0);
      expect(level(testRules["sonarjs/cognitive-complexity"])).toBe(2);
    },
    LINT_TIMEOUT_MS,
  );

  it("wires the tools/ lint invocation into the Makefile's lint target, alongside the app lint", () => {
    const onFailure = ' || { code=$$?; status=1; [ "$$code" != 2 ] || unused=1; }; \\';
    expect(recipe("lint")).toEqual([
      "\t$(repo-run) 'sh scripts/require-workspace-dependencies.sh projects/marketing infra'",
      "\t@status=0; unused=0; \\",
      "\tdocker compose run --rm ${s} npm run lint -- $(filter-out ../% infra/%,$(FILES))" +
        onFailure,
      "\tdocker compose run --rm -v app_node_modules:/node_modules:ro ${s} npm run lint:tools" +
        onFailure,
      '\tdocker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR)/infra:/infra:ro" ${s} npm run lint:infra' +
        onFailure,
      '\tdocker compose run --rm -v app_node_modules:/node_modules:ro -v "$(CURDIR)/scripts:/scripts:ro" ${s} npm run lint:scripts' +
        onFailure,
      "\t[ \"$$unused\" = 0 ] || echo 'An area exited 2. If the output above names suppressions that do not occur anymore, make lint-suppressions removes them; it also records every current finding of the held rules, so review its diff.'; \\",
      "\texit $$status",
      "\t$(repo-run) 'cd projects/marketing && node_modules/.bin/knip --dependencies --treat-config-hints-as-errors'",
      "\t$(repo-run) 'cd infra && ../projects/marketing/node_modules/.bin/knip --dependencies --treat-config-hints-as-errors'",
    ]);
    const { scripts } = JSON.parse(readRepoFile("projects/marketing/package.json"));
    expect(scripts.lint).toContain("--suppressions-location eslint-suppressions.json");
    expect(scripts.lint).not.toContain("check-shape-plugin-pin");
    expect(scripts["lint:tools"]).toContain(
      "--suppressions-location tools/eslint-suppressions.json",
    );
    expect(scripts["lint:infra"]).toContain("--suppressions-location eslint-suppressions.json");
    expect(scripts["lint:scripts"]).toContain("--suppressions-location eslint-suppressions.json");
    for (const line of [...recipe("lint"), ...Object.values(scripts)]) {
      expect(line).not.toMatch(/--suppress-all|--suppress-rule|--prune-suppressions/);
    }
  });

  it("re-records every area, suppressing before pruning", () => {
    const body = recipe("lint-suppressions").join("\n");
    const areas = [
      ["app", "eslint-suppressions.json"],
      ["tools/", "tools/eslint-suppressions.json"],
      ["infra/", "eslint-suppressions.json"],
      ["scripts/", "eslint-suppressions.json"],
    ];
    let from = 0;
    for (const [area, list] of areas) {
      for (const step of [
        `echo 'lint-suppressions: ${area}, recording'`,
        `--suppressions-location ${list} --suppress-rule `,
        `echo 'lint-suppressions: ${area}, pruning'`,
        `--suppressions-location ${list} --prune-suppressions`,
      ]) {
        const at = body.indexOf(step, from);
        expect(at, `${area}: ${step}`).toBeGreaterThanOrEqual(from);
        from = at + step.length;
      }
    }
    expect(body).toContain("shapeRules");
    expect(body.split("--suppress-rule max-lines,sonarjs/cognitive-complexity ")).toHaveLength(4);
    expect(body.match(/\|\| status=1;/g)).toHaveLength(9);
    expect(body.trimEnd()).toMatch(/\texit \$\$status$/);
    expect(body).not.toMatch(/--suppress-all|FILES/);
  });

  it("mounts nothing for the tools/ pass inside projects/marketing's bind mount, so Docker creates no host mountpoint", () => {
    const [, , , toolsLine, infrastructureLine, scriptsLine] = recipe("lint");
    for (const line of [toolsLine, infrastructureLine, scriptsLine]) {
      expect(line, "a lint recipe line is missing").toEqual(expect.any(String));
      expect(line).not.toMatch(/:\/app\//);
    }
    expect(readRepoFile("projects/marketing/package.json")).toMatch(
      /"lint:tools": "cd \/ && eslint --config tools\/eslint\.config\.mjs --suppressions-location tools\/eslint-suppressions\.json tools"/,
    );
  });

  it("fails on any warning in the infrastructure and root scripts passes", () => {
    const manifest = readRepoFile("projects/marketing/package.json");
    expect(manifest).toContain(
      '"lint:infra": "cd /infra && eslint --max-warnings 0 --suppressions-location eslint-suppressions.json ."',
    );
    expect(manifest).toContain(
      '"lint:scripts": "cd /scripts && eslint --max-warnings 0 --suppressions-location eslint-suppressions.json ."',
    );
  });

  it("applies rules suited to plain Node tooling, not the web-framework rules projects/marketing applies", () => {
    const config = readRepoFile("tools/eslint.config.mjs");
    expect(config).toMatch(/@eslint\/js/);
    expect(config).not.toMatch(/eslint-config-next/);
  });

  it("parses tools/inline-script-hashes/index.js as CommonJS, every other tools/ file as a module", () => {
    const config = readRepoFile("tools/eslint.config.mjs");
    expect(config).toMatch(/sourceType:\s*["']commonjs["']/);
    expect(config).toMatch(/inline-script-hashes\/index\.js/);
  });

  it(
    "reports the same result when run again with nothing changed",
    async () => {
      const app = nestedSandbox();

      const first = await lintTools(app);
      const second = await lintTools(app);

      expect(second).toEqual(first);
    },
    LINT_TIMEOUT_MS,
  );

  it(
    "reports only its own result when two runs happen at the same time",
    async () => {
      const cleanApp = nestedSandbox();
      const dirtyApp = nestedSandbox();
      writeFileSync(path.join(dirtyApp, "tools", "probe.js"), "const unused = 1;\n");

      const [clean, dirty] = await Promise.all([lintTools(cleanApp), lintTools(dirtyApp)]);

      expect(clean.status, `expected the clean sandbox to stay clean:\n${clean.stdout}`).toBe(0);
      expect(dirty.status).not.toBe(0);
      expect(dirty.stdout).toMatch(/probe\.js/);
    },
    LINT_TIMEOUT_MS,
  );

  it("stops waiting for a lint run that never finishes once its timeout passes", async () => {
    const started = Date.now();

    // The trailing `true` stops any shell from exec-ing `sleep` in place of itself:
    // dash forks it anyway, and busybox forks it here, so every shell leaves a child
    // that outlives the `sh` the timeout signals.
    const result = await shAsync("sleep 600; true", { timeout: 200 });

    expect(Date.now() - started).toBeLessThan(4000);
    expect(result.status).not.toBe(0);
  });

  it("leaves no process of a timed-out run behind, whatever the shell forked", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "lint-tools-pid-"));
    const pidFile = path.join(dir, "pid");
    let pid;
    try {
      const started = Date.now();

      const result = await shAsync(`sleep 600 & echo $! > '${pidFile}'; wait`, { timeout: 500 });
      pid = Number(readFileSync(pidFile, "utf8"));

      expect(Date.now() - started).toBeLessThan(4000);
      expect(result.status).not.toBe(0);
      expect(Number.isInteger(pid) && pid > 0, "the shell should have recorded its child").toBe(
        true,
      );
      for (let attempt = 0; attempt < 40 && isAlive(pid); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(isAlive(pid), `process ${pid} of the timed-out run is still running`).toBe(false);
    } finally {
      if (Number.isInteger(pid) && pid > 0) {
        try {
          process.kill(pid, "SIGKILL");
        } catch {
          // Already gone, which is the outcome the test asks for.
        }
      }
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("gives every test that runs the tools/ lint one finite allowance past the 5 s default", () => {
    const pinTitle =
      "gives every test that runs the tools/ lint one finite allowance past the 5 s default";
    const lintTitles = [
      "runs tools/eslint.config.mjs over tools/, laid out as make lint lays it out, and reports no problem",
      "fails and names the file when a file under tools/ violates a rule the recommended set catches",
      "exits clean when tools/ holds only its own config",
      "reports the same result when run again with nothing changed",
      "reports only its own result when two runs happen at the same time",
      "holds tools/ to the same two suppression settings as the app and applies no promise rule there",
      "writes the length limit of 800 and the complexity limit of 15 in the area's configuration, the length limit off for its test path",
    ];
    const source = readRepoFile("tools/ci-gate/tests/lint-tools.test.js")
      .split("\n")
      .filter((line) => !/^\s*(\/\/|\/?\*)/.test(line))
      .join("\n");
    const bodies = new Map();
    const starts = [...source.matchAll(/\n {2}it\(\s*(['"])(.*?)\1/g)];
    starts.forEach((match, index) => {
      const end = index + 1 < starts.length ? starts[index + 1].index : undefined;
      bodies.set(match[2], source.slice(match.index, end));
    });

    const declared = /const LINT_TIMEOUT_MS = ([\d_]+);/.exec(source);
    expect(declared, "LINT_TIMEOUT_MS must be a finite number of milliseconds").not.toBeNull();
    const allowance = Number(declared[1].replaceAll("_", ""));
    expect(allowance).toBeGreaterThanOrEqual(30_000);
    expect(allowance).toBeLessThanOrEqual(300_000);

    const helper = /function lintTools\([^)]*\) \{[\s\S]*?\n\}/.exec(source)?.[0];
    expect(helper, "missing lintTools helper").toBeDefined();
    expect(helper).toMatch(/shAsync\(/);
    expect(helper).toMatch(/timeout: LINT_TIMEOUT_MS/);

    for (const title of lintTitles) {
      const body = bodies.get(title);
      expect(body, `missing test: ${title}`).toBeDefined();
      expect(body, `${title} must lint through lintTools`).toMatch(/lintTools\(/);
      // A synchronous `sh` blocks vitest's timer, so the allowance could not end a hung lint.
      expect(body, `${title} must not run a lint through the synchronous sh`).not.toMatch(/\bsh\(/);
      expect(body, `${title} must not run eslint directly`).not.toMatch(/npx eslint/);
      expect(body.trimEnd(), `${title} must use the allowance`).toMatch(
        /\},\s*LINT_TIMEOUT_MS,?\s*\);(\n\}\);)?$/,
      );
    }
    for (const [title, body] of bodies) {
      if (title === pinTitle || lintTitles.includes(title)) continue;
      expect(body, `${title} runs the lint without the allowance`).not.toMatch(
        /npx eslint|lintTools\(/,
      );
    }
  });
});
