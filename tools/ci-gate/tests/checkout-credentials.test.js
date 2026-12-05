import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readRepoFile } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency. The
// parser resolves the `&checkout` anchor, so every job aliasing it is read.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

const WORKFLOWS = ".github/workflows";

const workflows = readdirSync(path.join(ROOT, WORKFLOWS))
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => [file, parse(readRepoFile(`${WORKFLOWS}/${file}`))]);

const checkouts = workflows.flatMap(([file, workflow]) =>
  Object.entries(workflow.jobs ?? {}).flatMap(([job, { steps = [] }]) =>
    steps
      .filter((step) => /^actions\/checkout@/.test(step.uses ?? ""))
      .map((step) => [`${file} ${job}: ${step.name ?? step.uses}`, step.with ?? {}]),
  ),
);

describe("workflow checkouts", () => {
  it("reads both workflows and every checkout their jobs run", () => {
    expect(checkouts.filter(([name]) => name.startsWith("ci.yml ")).length).toBeGreaterThanOrEqual(
      7,
    );
    expect(checkouts.filter(([name]) => name.startsWith("deploy.yml ")).length).toBe(2);
  });

  // No step after any checkout needs the token in the working copy, so the
  // repository keeps no list of exceptions.
  it.each(checkouts)("%s leaves no repository token in the working copy", (_name, inputs) => {
    expect(inputs["persist-credentials"]).toBe(false);
  });
});

describe("workflow token permissions", () => {
  // Each job declares what its steps use, so a grant at workflow level would
  // reach every job, including one added later, whatever it needs.
  it.each(workflows)("%s grants nothing at workflow level", (_file, workflow) => {
    expect(workflow.permissions).toEqual({});
  });
});
