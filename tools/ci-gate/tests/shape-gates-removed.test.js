import { describe, expect, it } from "vitest";
import { makefileTargets, sh } from "./sh.js";

/**
 * File length and complexity are held by the lint (EWM-227), so the commands that
 * ran the project's own length and complexity gates are gone, with no stand-in.
 * Make is not in the image these tests run in, so the Makefile is read as text:
 * a target with no rule is one make refuses as unknown.
 */
const REMOVED = [
  "shape",
  "shape-size",
  "shape-size-report",
  "shape-size-update",
  "shape-complexity",
  "shape-complexity-report",
  "shape-complexity-update",
  "shape-apply-drift",
];

describe("the removed code-shape commands", () => {
  it("treats a removed command as an unknown target", () => {
    const targets = makefileTargets();
    expect(targets).toContain("shape-duplication");
    const help = sh("sh scripts/make-help.sh Makefile");
    expect(help.status, help.stderr).toBe(0);
    const listed = help.stdout.split("\n").map((line) => line.split(/\s+/)[0]);
    expect(listed).toContain("shape-duplication");
    for (const target of REMOVED) {
      expect(targets, target).not.toContain(target);
      expect(listed, target).not.toContain(target);
    }
  });
});
