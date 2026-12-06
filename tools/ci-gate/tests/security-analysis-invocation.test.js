import { describe, expect, it } from "vitest";
import { makefileRecipe, makefileTargets } from "./sh.js";

/**
 * The analyser's verdicts need Docker and the network, which these tests do
 * not have, so they are observed rather than tested. What decides them is the
 * recipe's own text, which is read here as the other gate tests read the
 * Makefile: the Node image has no `make`.
 */
function semgrepArguments() {
  const command = makefileRecipe("security-analysis")
    .map((line) => line.replace(/\\$/, "").trim())
    .join(" ");
  const start = command.indexOf("semgrep scan ");
  expect(start).toBeGreaterThanOrEqual(0);
  return command.slice(start + "semgrep scan ".length).split(/\s+/);
}

describe("the security analysis runs the analyser as the specification asks", () => {
  it("fails on a finding or an unparsable file, names the file, and sends no metrics", () => {
    expect(makefileTargets()).toContain("security-analysis");
    const args = semgrepArguments();

    expect(args).toEqual(
      expect.arrayContaining(["--error", "--strict", "--verbose", "--metrics=off"]),
    );
  });

  it("runs the registry's TypeScript and JavaScript rule sets and no others", () => {
    expect(makefileTargets()).toContain("security-analysis");
    const args = semgrepArguments();
    const configs = args.flatMap((arg, index) => (arg === "--config" ? [args[index + 1]] : []));

    expect(configs.sort()).toEqual(["p/javascript", "p/typescript"]);
    expect(args.filter((arg) => arg.startsWith("--config="))).toEqual([]);
  });

  it("reads the four source directories", () => {
    expect(makefileTargets()).toContain("security-analysis");

    expect(semgrepArguments().slice(-4)).toEqual([
      "projects/marketing",
      "infra",
      "tools",
      "scripts",
    ]);
  });
});
