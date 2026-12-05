import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readRepoFile, sh } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

const workflow = parse(readRepoFile(".github/workflows/ci.yml"));
const jobs = workflow.jobs ?? {};
const ciSteps = jobs.ci?.steps ?? [];
const draftNotice = ciSteps.find(
  (step) => step.name === "Report that the gate does not start on a draft pull request",
);
const failStep = ciSteps.find((step) => step.name === "Fail if any check did not pass");

describe("CI on draft pull requests", () => {
  it("lists the events that start and stop a draft, beside the ones it already had", () => {
    expect(workflow.on.pull_request.types).toEqual([
      "opened",
      "synchronize",
      "reopened",
      "ready_for_review",
      "converted_to_draft",
      "closed",
    ]);
  });

  it("skips the first job on a draft and on closed, and lets an event with no pull request run", () => {
    expect(jobs["runner-target"].if).toBe(
      "${{ !github.event.pull_request.draft && github.event.action != 'closed' }}",
    );
  });

  it("holds the draft condition on the first job alone, which every check job needs", () => {
    const others = Object.entries(jobs).filter(([name]) => name !== "runner-target");
    for (const [, job] of others) expect(String(job.if ?? "")).not.toContain("draft");
    for (const name of ["lint", "typecheck", "shape", "audit", "test-infrastructure", "app"]) {
      expect(jobs[name].needs).toContain("runner-target");
    }
  });

  it("passes CI with a notice when the first job was skipped", () => {
    expect(draftNotice?.if).toBe("needs.runner-target.result == 'skipped'");
    const result = sh(draftNotice?.run ?? "exit 1");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("::notice::");
    expect(result.stdout).toContain("The gate does not start on a draft pull request");
  });

  it("fails CI on a check that did not pass only when the gate started", () => {
    expect(failStep?.if).toBe(
      "needs.runner-target.result != 'skipped' && (contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') || contains(needs.*.result, 'skipped'))",
    );
  });
});

describe("CI's concurrency group", () => {
  it("is made of the workflow, the head repository, the branch and the event, and cancels the run in progress", () => {
    expect(workflow.concurrency).toEqual({
      group:
        "${{ github.workflow }}-${{ github.event.pull_request.head.repo.full_name || github.repository }}-${{ github.head_ref || github.ref_name }}-${{ github.event_name }}",
      "cancel-in-progress": true,
    });
  });
});
