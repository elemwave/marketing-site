import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const GATE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../run.js");
const ALLOWLIST = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../config/audit-allowlist.json",
);

/** What `npm audit --json` printed with no network on 5 December 2026. */
const UNREACHABLE_ADVISORY_SERVICE = JSON.stringify({
  message:
    "request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed, " +
    "reason: getaddrinfo EAI_AGAIN registry.npmjs.org",
  error: { summary: "", detail: "" },
});

const HIGH_ADVISORY = "https://github.com/advisories/GHSA-mh99-v99m-4gvg";

const REPORT_WITH_HIGH_FINDING = JSON.stringify({
  auditReportVersion: 2,
  vulnerabilities: {
    "brace-expansion": {
      name: "brace-expansion",
      severity: "high",
      via: [
        { title: "brace-expansion: DoS", url: HIGH_ADVISORY, severity: "high", range: "<=5.0.7" },
      ],
      nodes: ["node_modules/brace-expansion"],
    },
  },
});

let fakeNpmDirectory;

/**
 * Runs the gate as `make audit` does, with an `npm` first on the PATH that
 * prints `answer` on standard output, `errors` on standard error, and exits
 * with `status`.
 */
function runGate(scope, { answer, errors = "", status }) {
  writeFileSync(path.join(fakeNpmDirectory, "answer"), answer);
  writeFileSync(path.join(fakeNpmDirectory, "errors"), errors);
  writeFileSync(
    path.join(fakeNpmDirectory, "npm"),
    `#!/bin/sh\ncat "${path.join(fakeNpmDirectory, "answer")}"\n` +
      `cat "${path.join(fakeNpmDirectory, "errors")}" >&2\nexit ${status}\n`,
  );
  chmodSync(path.join(fakeNpmDirectory, "npm"), 0o755);

  const result = spawnSync(process.execPath, [GATE, "--scope", scope], {
    env: { ...process.env, PATH: `${fakeNpmDirectory}${path.delimiter}${process.env.PATH}` },
    encoding: "utf8",
  });

  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function expectCouldNotRun({ status, output }) {
  expect(status).toBe(1);
  expect(output).toMatch(/^Vulnerability gate could not run: .*nothing was audited/m);
  expect(output).not.toMatch(/passed/);
}

beforeEach(() => {
  fakeNpmDirectory = mkdtempSync(path.join(tmpdir(), "audit-gate-npm-"));
});

afterEach(() => {
  rmSync(fakeNpmDirectory, { recursive: true, force: true });
});

describe("the vulnerability gate when npm answers without an audit report", () => {
  it("does not pass a scope with no recorded exceptions", () => {
    const { status, output } = runGate("marketing", {
      answer: UNREACHABLE_ADVISORY_SERVICE,
      status: 1,
    });

    expect(status).toBe(1);
    expect(output).toMatch(/^Vulnerability gate could not run: .*nothing was audited/m);
    expect(output).toMatch(/advisory service could not be reached/);
    expect(output).toContain("getaddrinfo EAI_AGAIN registry.npmjs.org");
    expect(output).not.toMatch(/passed/);
  });

  it("fails a scope with recorded exceptions as could not run, naming none of them", () => {
    const recorded = JSON.parse(readFileSync(ALLOWLIST, "utf8")).infrastructure;
    expect(recorded.length).toBeGreaterThan(0);

    const { status, output } = runGate("infrastructure", {
      answer: UNREACHABLE_ADVISORY_SERVICE,
      status: 1,
    });

    expect(status).toBe(1);
    expect(output).toMatch(/^Vulnerability gate could not run: .*nothing was audited/m);
    expect(output).not.toMatch(/no longer match|Remove them|Expired|extend or remove/i);
    for (const allowance of recorded) {
      expect(output).not.toContain(allowance.advisory);
    }
  });

  it("fails as could not run on empty output", () => {
    expectCouldNotRun(runGate("marketing", { answer: "", status: 1 }));
  });

  it("fails as could not run on output that is not JSON", () => {
    const result = runGate("marketing", { answer: "npm ERR! something went wrong", status: 1 });

    expectCouldNotRun(result);
    expect(result.output).toContain("npm ERR! something went wrong");
    expect(result.output).not.toMatch(/could not be reached/);
  });

  it("names the outage when npm prints nothing on standard output and an unreachable registry on standard error", () => {
    const result = runGate("marketing", {
      answer: "",
      errors:
        "npm error code EAI_AGAIN\nnpm error request to https://registry.npmjs.org/ failed, reason: getaddrinfo EAI_AGAIN registry.npmjs.org\n",
      status: 1,
    });

    expectCouldNotRun(result);
    expect(result.output).toMatch(/advisory service could not be reached/);
    expect(result.output).toContain("getaddrinfo EAI_AGAIN registry.npmjs.org");
  });

  it("names the outage when npm prints text that is not JSON naming an unreachable registry", () => {
    const result = runGate("marketing", {
      answer: "npm error code ECONNRESET\nnpm error network aborted\n",
      status: 1,
    });

    expectCouldNotRun(result);
    expect(result.output).toMatch(/advisory service could not be reached/);
    expect(result.output).toContain("ECONNRESET");
  });
});

describe("the vulnerability gate when npm answers with an audit report", () => {
  it("passes a complete report with no findings when npm exits 0", () => {
    const { status, output } = runGate("marketing", {
      answer: JSON.stringify({ auditReportVersion: 2, vulnerabilities: {} }),
      status: 0,
    });

    expect(status).toBe(0);
    expect(output).toContain('Vulnerability gate passed for scope "marketing".');
  });

  it("evaluates a complete report naming a finding when npm exits non-zero", () => {
    const { status, output } = runGate("marketing", {
      answer: REPORT_WITH_HIGH_FINDING,
      status: 1,
    });

    expect(status).toBe(1);
    expect(output).toContain('Unallowed high or critical advisories in scope "marketing"');
    expect(output).toContain(HIGH_ADVISORY);
  });
});
