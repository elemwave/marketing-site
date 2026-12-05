import { describe, expect, it } from "vitest";
import { executableLines, readRepoFile } from "./sh.js";

// Read as text: the script is bash, and the Node image these tests run in carries no bash.
describe("the duplication check runs the detector the app workspace installed", () => {
  const script = () =>
    executableLines(readRepoFile("scripts/check-duplication-budgets.sh")).join("\n");
  /** Each `docker run` command of the script, with its continuation lines. */
  const runs = () =>
    script()
      .split(/(?=^ *(?:if ! )?docker run )/m)
      .filter((part) => /^ *(?:if ! )?docker run /.test(part));
  const detectorRun = () => runs().find((run) => run.includes("--reporters json"));
  const guardRun = () => runs().find((run) => run.includes("require-workspace-dependencies.sh"));

  it("runs the installed launcher with no network to fetch another", () => {
    expect(detectorRun()).toMatch(/^ {4}--network none \\$/m);
    expect(detectorRun()).toMatch(
      /^ {4}\/repo\/projects\/marketing\/node_modules\/\.bin\/jscpd \\$/m,
    );
  });

  it("fetches nothing and names no version of its own", () => {
    expect(script()).not.toMatch(/\bnpx\b/);
    expect(script()).not.toMatch(/JSCPD_VERSION/);
    expect(script()).not.toMatch(/npm_config_cache/);
  });

  /**
   * The script's own top-level `docker run` commands, each with its continuation lines: a column-0
   * start, outside every function body (`name() {` to the next column-0 `}`). Text position says
   * nothing about run order for a command a function or a condition holds, since that runs when it
   * is called or when its condition is met; for a top-level statement it is the run order, because
   * the script has no loop or jump that revisits an earlier statement.
   */
  const topLevelRuns = () => {
    const commands = [];
    let insideFunction = false;
    let continuing = false;
    for (const line of executableLines(readRepoFile("scripts/check-duplication-budgets.sh"))) {
      if (continuing) {
        commands[commands.length - 1] += `\n${line}`;
        continuing = line.endsWith("\\");
      } else if (insideFunction) {
        insideFunction = !/^\}\s*$/.test(line);
      } else if (/^[A-Za-z_][\w-]*\(\)\s*\{\s*$/.test(line)) {
        insideFunction = true;
      } else if (/^(?:if ! )?docker run /.test(line)) {
        commands.push(line);
        continuing = line.endsWith("\\");
      }
    }
    return commands;
  };
  const topLevelIndexOf = (marker) =>
    topLevelRuns().findIndex((command) => command.includes(marker));

  it("refuses a stale or missing app workspace install before it measures, as unusable tooling", () => {
    expect(guardRun()).toMatch(
      /sh scripts\/require-workspace-dependencies\.sh projects\/marketing \|\| exit 2$/m,
    );
    // Both are top-level statements, so the guard's earlier place is the order they run in; a guard
    // wrapped in a function or a condition is not found there, and fails this rather than passing.
    const guard = topLevelIndexOf("require-workspace-dependencies.sh");
    const detector = topLevelIndexOf("--reporters json");
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(detector).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(detector);
  });
});
