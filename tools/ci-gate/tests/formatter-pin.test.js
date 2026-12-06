import { describe, expect, it } from "vitest";
import { readRepoFile } from "./sh.js";

/**
 * Every Prettier-running test uses whatever is installed, so nothing else holds
 * the formatter at one exact version: a caret in the manifest, or a lock file
 * naming another release, would lay the tree out differently on each install.
 */
const PINNED = "3.10.2";
const WORKSPACE = "projects/marketing";

const manifest = JSON.parse(readRepoFile(`${WORKSPACE}/package.json`));
const lock = JSON.parse(readRepoFile(`${WORKSPACE}/package-lock.json`));

describe("the formatter's version", () => {
  it("is pinned exactly, as a development dependency of the app workspace", () => {
    expect(manifest.devDependencies.prettier).toBe(PINNED);
    expect(manifest.dependencies?.prettier).toBeUndefined();
  });

  it("is locked at the same version, and the lock file's root asks for it exactly", () => {
    expect(lock.packages[""].devDependencies.prettier).toBe(PINNED);
    expect(lock.packages["node_modules/prettier"].version).toBe(PINNED);
  });

  it("is held by no other workspace, so one version formats the whole tree", () => {
    const infrastructure = JSON.parse(readRepoFile("infra/package.json"));
    expect({
      ...infrastructure.dependencies,
      ...infrastructure.devDependencies,
    }).not.toHaveProperty("prettier");
  });
});
