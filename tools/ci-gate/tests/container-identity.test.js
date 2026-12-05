import { describe, expect, it } from "vitest";
import { executableLines, readRepoFile } from "./sh.js";

/** The Makefile's executable assignment of one exported identifier, comments left out. */
function assignment(name) {
  const lines = executableLines(readRepoFile("Makefile")).filter((line) =>
    line.startsWith(`export ${name} `),
  );
  expect(lines).toHaveLength(1);
  return lines[0];
}

/** Each `docker run` command of a script, with its continuation lines, comments left out. */
function dockerRuns(relativePath) {
  return executableLines(readRepoFile(relativePath))
    .join("\n")
    .split(/(?=^ *(?:if ! )?docker run )/m)
    .filter((part) => /^ *(?:if ! )?docker run /.test(part));
}

describe("the identity containers that mount the working tree run as", () => {
  // `?=` keeps a value the caller exported; otherwise the user `sudo` names
  // comes before `id`, which under `sudo` answers root's 0:0.
  it("takes the user and group who invoked sudo before the ones id reports", () => {
    expect(assignment("HOST_UID")).toBe("export HOST_UID ?= $(or $(SUDO_UID),$(shell id -u))");
    expect(assignment("HOST_GID")).toBe("export HOST_GID ?= $(or $(SUDO_GID),$(shell id -g))");
  });

  // `make shape-duplication` runs this script, so it reads the identity the
  // Makefile exports and falls back to `id` only when run on its own.
  it("is the Makefile identity in every container of the duplication check", () => {
    const script = executableLines(readRepoFile("scripts/check-duplication-budgets.sh")).join("\n");
    expect(script).toMatch(
      /^container_user="\$\{HOST_UID:-\$\(id -u\)\}:\$\{HOST_GID:-\$\(id -g\)\}"$/m,
    );

    // Every `docker run` the script has, however many it grows to: the count is
    // read from the script, so a run added later cannot go unchecked.
    const runs = dockerRuns("scripts/check-duplication-budgets.sh");
    const occurrences = script.match(/\bdocker run /g) ?? [];
    expect(runs.length).toBeGreaterThan(0);
    expect(runs).toHaveLength(occurrences.length);
    for (const run of runs) expect(run).toMatch(/^ *-u "\$container_user" \\$/m);
  });
});
