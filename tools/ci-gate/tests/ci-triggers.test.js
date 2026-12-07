import { createRequire } from "node:module";
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readRepoFile } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

const WORKFLOWS_DIR = ".github/workflows";
const workflowFiles = readdirSync(path.join(ROOT, WORKFLOWS_DIR)).filter((name) =>
  /\.ya?ml$/.test(name),
);
const workflow = parse(readRepoFile(`${WORKFLOWS_DIR}/ci.yml`));
const jobs = workflow.jobs ?? {};
const ciJob = jobs.ci ?? {};
const ciSteps = ciJob.steps ?? [];
const CHECK_JOBS = [
  "lint",
  "format",
  "typecheck",
  "shape",
  "audit",
  "security-analysis",
  "test-infrastructure",
  "app",
];
const JOBS_WITH_A_CONDITION = ["ci", "dispatch-deploy", "record-unpublished"];

describe("When CI starts", () => {
  it("declares no pull-request trigger in any workflow of the repository", () => {
    expect(workflowFiles).toContain("ci.yml");
    for (const name of workflowFiles) {
      const triggers = Object.keys(parse(readRepoFile(`${WORKFLOWS_DIR}/${name}`)).on ?? {});
      expect(triggers, name).not.toContain("pull_request");
      expect(triggers, name).not.toContain("pull_request_target");
    }
  });

  it("starts on a push to staging or main and by hand, and on nothing else", () => {
    expect(Object.keys(workflow.on).sort()).toEqual(["push", "workflow_dispatch"]);
    expect(workflow.on.push).toEqual({ branches: ["staging", "main"] });
  });

  it("takes no input on a manual run", () => {
    expect(Object.keys(workflow.on)).toContain("workflow_dispatch");
    expect(workflow.on.workflow_dispatch?.inputs).toBeUndefined();
  });
});

describe("Which jobs CI runs, and its verdict", () => {
  it("leaves no condition on the first job and has every check job wait for it", () => {
    expect(jobs["runner-target"]).toBeDefined();
    expect(jobs["runner-target"].if).toBeUndefined();
    for (const [name, job] of Object.entries(jobs)) {
      if (!JOBS_WITH_A_CONDITION.includes(name)) expect(job.if, name).toBeUndefined();
    }
    for (const name of CHECK_JOBS) expect(jobs[name].needs, name).toContain("runner-target");
  });

  it("holds the CI job to a bare cancelled guard", () => {
    expect(ciJob.if).toBe("${{ !cancelled() }}");
  });

  it("fails the CI job when any job it needs failed, was cancelled or was skipped, the first job included", () => {
    const failStep = ciSteps.find((step) => step.name === "Fail if any check did not pass");
    expect(failStep?.if).toBe(
      "contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') || contains(needs.*.result, 'skipped')",
    );
    expect(ciJob.needs).toContain("runner-target");
  });

  it("reports nothing about draft pull requests", () => {
    for (const step of ciSteps) expect(String(step.name ?? "")).not.toMatch(/draft/i);
    expect(ciSteps.map((step) => step.name)).toEqual(["Fail if any check did not pass"]);
  });

  it("lets a refused registry sign-in fail its job", () => {
    for (const [name, job] of Object.entries(jobs)) {
      for (const step of job.steps ?? []) {
        expect(step["continue-on-error"], `${name}: ${step.name ?? step.uses}`).toBeUndefined();
      }
    }
  });
});

describe("CI's concurrency group", () => {
  it("groups runs by workflow, branch and event, and cancels the run in progress", () => {
    expect(workflow.concurrency).toEqual({
      group: "${{ github.workflow }}-${{ github.ref_name }}-${{ github.event_name }}",
      "cancel-in-progress": true,
    });
  });
});
