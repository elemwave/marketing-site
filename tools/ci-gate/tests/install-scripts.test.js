import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, sh } from "./sh.js";

describe("install scripts", () => {
  // Every install in a workspace reads that workspace's own npm configuration,
  // so asking npm for the setting it will apply proves what a misspelt key or
  // a file in the wrong directory would not. The variable is cleared so a
  // setting in the caller's environment cannot stand in for the file.
  it("withholds install scripts from installs in each workspace", () => {
    for (const workspace of ["projects/marketing", "infra"]) {
      const result = sh("env -u npm_config_ignore_scripts npm config get ignore-scripts", {
        cwd: path.join(ROOT, workspace),
      });

      expect(result.status, `${workspace}: ${result.stderr}`).toBe(0);
      expect(result.stdout.trim(), workspace).toBe("true");
    }
  });
});
