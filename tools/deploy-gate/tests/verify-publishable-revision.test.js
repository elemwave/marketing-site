import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sh } from "../../ci-gate/tests/sh.js";

const SCRIPT = "scripts/verify-publishable-revision.sh";
const REVISION = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const REVISION_UPPER = "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const BRANCH = "main";

function runGate({
  revision = REVISION,
  branch = BRANCH,
  extraArguments = [],
  ancestorExit = 0,
  fetchExit = 0,
  extraEnv = {},
} = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "deploy-gate-"));
  const bin = path.join(dir, "bin");
  mkdirSync(bin);
  const gitLog = path.join(dir, "git.log");
  const ghLog = path.join(dir, "gh.log");
  const gitLogJson = JSON.stringify(gitLog);
  const ghLogJson = JSON.stringify(ghLog);
  const nFileJson = JSON.stringify(path.join(dir, "gh-n"));
  const responsesDirJson = JSON.stringify(dir);

  writeFileSync(
    path.join(bin, "git"),
    `#!/bin/sh
{
  printf 'ARGS'
  for arg in "$@"; do
    printf '|%s' "$arg"
  done
  printf '\\n'
} >> ${gitLogJson}
for arg in "$@"; do
  if [ "$arg" = checkout ]; then
    printf 'checkout-forbidden\\n' >&2
    exit 99
  fi
done
case "$1" in
  fetch) exit ${fetchExit} ;;
  merge-base)
    if [ "$2" = --is-ancestor ]; then
      exit ${ancestorExit}
    fi
    exit 0
    ;;
  *) exit 0 ;;
esac
`,
    { mode: 0o755 },
  );

  writeFileSync(
    path.join(bin, "gh"),
    `#!/bin/sh
{
  printf 'ARGS'
  for arg in "$@"; do
    printf '|%s' "$arg"
  done
  printf '\\n'
} >> ${ghLogJson}
nfile=${nFileJson}
n=$(cat "$nfile" 2>/dev/null || echo 0)
n=$((n + 1))
printf '%s\\n' "$n" > "$nfile"
file=${responsesDirJson}/gh-$n.json
if [ -f "$file" ]; then
  cat "$file"
  exit 0
fi
printf '%s\\n' '{"total_count":0,"check_runs":[]}'
exit 0
`,
    { mode: 0o755 },
  );

  const started = Date.now();
  const result = sh(
    [SCRIPT, revision, branch, ...extraArguments]
      .filter((argument) => argument !== null)
      .map((argument) => JSON.stringify(argument))
      .join(" "),
    {
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        GH_TOKEN: extraEnv.GH_TOKEN === undefined ? "test-token" : extraEnv.GH_TOKEN,
        ...extraEnv,
      },
    },
  );
  const gitInvocations = (() => {
    try {
      return readFileSync(gitLog, "utf8");
    } catch {
      return "";
    }
  })();
  const ghInvocations = (() => {
    try {
      return readFileSync(ghLog, "utf8");
    } catch {
      return "";
    }
  })();

  return {
    ...result,
    output: `${result.stdout}${result.stderr}`,
    gitInvocations,
    ghInvocations,
    elapsed: Date.now() - started,
  };
}

describe("verify-publishable-revision", () => {
  it("allows a reachable revision without a token and never calls gh", () => {
    const run = runGate({ extraEnv: { GH_TOKEN: "" } });

    expect(run.status).toBe(0);
    expect(run.output).not.toMatch(/::error /);
    expect(run.gitInvocations).toMatch(/\|fetch\|/);
    expect(run.gitInvocations).toMatch(
      /\|merge-base\|--is-ancestor\|aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\|origin\/main/,
    );
    expect(run.gitInvocations).not.toMatch(/\|checkout(\||$)/);
    expect(run.ghInvocations).toBe("");
  });

  it("refuses a call that does not name exactly a revision and a branch", () => {
    const tooFew = runGate({ branch: null });
    const tooMany = runGate({ extraArguments: ["elemwave/marketing-site"] });

    for (const run of [tooFew, tooMany]) {
      expect(run.status).toBe(1);
      expect(run.output).toMatch(/::error title=Invalid arguments/);
      expect(run.gitInvocations).toBe("");
      expect(run.ghInvocations).toBe("");
    }
  });

  it("allows an uppercase 40-character hexadecimal revision", () => {
    const run = runGate({ revision: REVISION_UPPER });

    expect(run.status).toBe(0);
    expect(run.gitInvocations).not.toMatch(/\|checkout(\||$)/);
    expect(run.ghInvocations).toBe("");
  });

  it("refuses a non-hexadecimal input before any git fetch", () => {
    const run = runGate({ revision: "malicious-branch" });

    expect(run.status).not.toBe(0);
    expect(run.output).toMatch(/::error title=/);
    expect(run.gitInvocations).toBe("");
    expect(run.ghInvocations).toBe("");
  });

  it("refuses when merge-base --is-ancestor fails, without treating that as a passed check", () => {
    const run = runGate({ ancestorExit: 1 });

    expect(run.status).not.toBe(0);
    expect(run.output).toMatch(/::error title=/);
    expect(run.output).not.toMatch(/required check/i);
    expect(run.gitInvocations).toMatch(/\|merge-base\|--is-ancestor\|/);
    expect(run.gitInvocations).not.toMatch(/\|checkout(\||$)/);
    expect(run.ghInvocations).toBe("");
  });
});
