import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "vitest";
import { isWarningLine } from "./fail-on-build-warnings.mjs";

const guard = join(import.meta.dirname, "fail-on-build-warnings.mjs");

function runGuard(script) {
  return spawnSync(process.execPath, [guard, process.execPath, "-e", script], {
    encoding: "utf8",
  });
}

const out = (text) => `process.stdout.write(${JSON.stringify(text)});`;
const err = (text) => `process.stderr.write(${JSON.stringify(text)});`;

test("a warning sign line fails the guard and is printed again", () => {
  const line = " ⚠ The config property `experimental.foo` is deprecated";
  const result = runGuard(out(`${line}\n`));
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(line);
});

test.each([
  [
    "a node process warning line",
    "(node:1234) DeprecationWarning: The `punycode` module is deprecated.",
  ],
  [
    "a node warning line with a deprecation code",
    "(node:1234) [DEP0005] DeprecationWarning: Buffer() is deprecated.",
  ],
  ["an npm warn line", "npm warn config production Use `--omit=dev` instead."],
])("%s fails the guard", (_name, line) => {
  const result = runGuard(err(`${line}\n`));
  expect(result.status).toBe(1);
  expect(result.stderr.split(line)).toHaveLength(3);
});

test("a compile line, a route table row and a route named warning pass", () => {
  const result = runGuard(
    out(" ✓ Compiled successfully in 4.2s\n├ ○ /warning-signs\n└ ○ /docs/no-warnings.html\n"),
  );
  expect(result.status).toBe(0);
});

test("a clean command exits zero and its output passes through", () => {
  const result = runGuard(out("Route (app)\n"));
  expect(result.status).toBe(0);
  expect(result.stdout).toBe("Route (app)\n");
});

test("output reaches the stream it was written on", () => {
  const result = runGuard(out("to stdout\n") + err("to stderr\n"));
  expect(result.stdout).toBe("to stdout\n");
  expect(result.stderr).toBe("to stderr\n");
});

test("a failing command keeps its own exit code even with a warning line", () => {
  expect(runGuard(`${out(" ⚠ something\n")}process.exitCode = 7;`).status).toBe(7);
});

test("each of two identical warning lines is reported", () => {
  const line = " ⚠ repeated";
  const result = runGuard(out(`${line}\n${line}\n`));
  expect(result.status).toBe(1);
  expect(result.stderr.split(line)).toHaveLength(3);
});

test("a warning written in pieces with the other stream between is still caught", () => {
  const script = `${out("(node:42) Experimental")}${err("between\n")}${out("Warning: piece\n")}`;
  const result = runGuard(script);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("(node:42) ExperimentalWarning: piece");
});

test("a final line with no line ending is judged", () => {
  const result = runGuard(out("npm warn trailing"));
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("npm warn trailing");
});

test("the failure message says where a warning is accepted", () => {
  expect(runGuard(out(" ⚠ x\n")).stderr).toContain("turbopack.ignoreIssue");
});

test("isWarningLine tells a warning line from an ordinary one", () => {
  expect(isWarningLine(" ⚠ deprecated option")).toBe(true);
  expect(isWarningLine("npm warn config production")).toBe(true);
  expect(isWarningLine(" ✓ Compiled successfully in 4.2s")).toBe(false);
});
