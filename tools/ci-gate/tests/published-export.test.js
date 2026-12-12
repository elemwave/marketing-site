import { describe, expect, it } from "vitest";
import { executableLines, readRepoFile } from "./sh.js";

/** Maps each top-level job name to its body text, from the two-space-indented job keys under `jobs:`. */
function parseJobs(lines) {
  const jobs = new Map();
  let inJobs = false;
  let current = null;
  for (const line of lines) {
    if (/^jobs:\s*$/.test(line)) {
      inJobs = true;
      continue;
    }
    if (!inJobs) continue;
    const key = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (key) {
      current = [];
      jobs.set(key[1], current);
      continue;
    }
    current?.push(line);
  }
  return new Map([...jobs].map(([name, body]) => [name, body.join("\n")]));
}

/** The text around the first occurrence of `marker`, wide enough to read a step's `with:` block. */
function around(text, marker, before = 300, after = 400) {
  const index = text.indexOf(marker);
  expect(index).toBeGreaterThanOrEqual(0);
  return text.slice(Math.max(0, index - before), index + after);
}

/** The text of the step titled `title`, up to the next step. */
function stepBody(job, title) {
  const start = job.indexOf(`- name: ${title}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const next = job.indexOf("\n      - name:", start + 1);
  return job.slice(start, next === -1 ? undefined : next);
}

/** Each `gh api` call in `text`, from `gh api` to the end of its command with continuation lines joined. */
function ghApiCalls(text) {
  return text
    .replace(/\\\n\s*/g, " ")
    .split("\n")
    .filter((line) => line.includes("gh api "))
    .map((line) => line.slice(line.indexOf("gh api ")));
}

describe("the published export is the export CI already checked", () => {
  const ciLines = executableLines(readRepoFile(".github/workflows/ci.yml"));
  const ciJobs = parseJobs(ciLines);
  const deployLines = executableLines(readRepoFile(".github/workflows/deploy.yml"));
  const deployJobs = parseJobs(deployLines);
  const deployJob = deployJobs.get("deploy") ?? "";
  const resolveStep = stepBody(deployJob, "Resolve the CI run that checked this revision");

  it("reads the two workflows this card changes", () => {
    expect(ciJobs.has("app")).toBe(true);
    expect(ciJobs.has("dispatch-deploy")).toBe(true);
    expect(deployJobs.has("deploy")).toBe(true);
  });

  it("uploads the checked export from the app job, after the browser tests and the performance budget", () => {
    const appJob = ciJobs.get("app");
    const e2eIndex = appJob.indexOf("make e2e");
    const budgetIndex = appJob.indexOf("make performance-budget");
    const uploadIndex = appJob.indexOf("checked-site-export-");
    expect(e2eIndex).toBeGreaterThanOrEqual(0);
    expect(budgetIndex).toBeGreaterThan(e2eIndex);
    expect(uploadIndex).toBeGreaterThan(budgetIndex);

    const block = around(appJob, "checked-site-export-");
    // By its major tag, or pinned to a commit with that major's release beside it.
    expect(block).toMatch(/uses: actions\/upload-artifact@(?:v7\b|[0-9a-f]{40} # v7\.\d+\.\d+)/);
    expect(block).toMatch(/name: checked-site-export-\$\{\{\s*github\.sha\s*\}\}/);
    expect(block).toMatch(/path: projects\/marketing\/out/);
    expect(block).toMatch(/if-no-files-found: error/);
    expect(block).toMatch(/retention-days: 7/);
  });

  it("limits the upload to a push to staging or main", () => {
    const appJob = ciJobs.get("app");
    const block = around(appJob, "checked-site-export-", 600, 100);
    expect(block).toMatch(/if:[^\n]*github\.event_name == 'push'/);
    expect(block).toMatch(/refs\/heads\/staging/);
    expect(block).toMatch(/refs\/heads\/main/);
  });

  it("does not rebuild the site on the deploy runner", () => {
    expect(deployJob).not.toMatch(/run: npm run build/);
    expect(deployJob).not.toMatch(/working-directory: projects\/marketing\s*\n\s*run: npm ci/);
  });

  it("downloads the checked export by run id before stamping the revision and deploying", () => {
    const downloadIndex = deployJob.indexOf("actions/download-artifact@");
    expect(downloadIndex).toBeGreaterThanOrEqual(0);

    const block = around(deployJob, "actions/download-artifact@", 100, 400);
    // By its major tag, or pinned to a commit with that major's release beside it.
    expect(block).toMatch(/actions\/download-artifact@(?:v8\b|[0-9a-f]{40} # v8\.\d+\.\d+)/);
    expect(block).toMatch(/run-id:/);
    expect(block).toMatch(/github-token: \$\{\{\s*github\.token\s*\}\}/);
    expect(block).toMatch(/name: checked-site-export-\$\{\{\s*env\.RELEASE_SHA\s*\}\}/);

    const stampIndex = deployJob.indexOf("out/version.json");
    const cdkDeployIndex = deployJob.indexOf("npx cdk deploy");
    expect(stampIndex).toBeGreaterThan(downloadIndex);
    expect(cdkDeployIndex).toBeGreaterThan(stampIndex);
  });

  it("refuses a run whose head sha or conclusion does not match", () => {
    expect(deployJob).toMatch(/head_sha/);
    expect(deployJob).toMatch(/RELEASE_SHA/);
    expect(resolveStep).toMatch(/actions\/runs\/\$run_id\/jobs/);
    expect(resolveStep).toMatch(/conclusion/);
  });

  it("judges the source run by its CI job, not by the run's own conclusion", () => {
    expect(resolveStep).toMatch(/select\(\.name == "CI"\)/);
    const runReads = ghApiCalls(resolveStep).filter((call) =>
      /actions\/runs\/\$\{?run_id\}?["'\s]/.test(call),
    );
    expect(runReads.length).toBeGreaterThan(0);
    for (const call of runReads) {
      expect(call).toMatch(/--jq '/);
      expect(call).not.toMatch(/conclusion|status/);
    }
    expect(resolveStep).not.toMatch(/gh run (view|watch)/);
    const jobsRead = ghApiCalls(resolveStep).find((call) => call.includes('/jobs"')) ?? "";
    const outsideJobsRead = resolveStep
      .replace(/\\\n\s*/g, " ")
      .replace(jobsRead, "")
      .replace(/\bci_conclusion\b/g, "");
    expect(outsideJobsRead).not.toMatch(/conclusion/);
  });

  it("accepts only a success conclusion of the CI job", () => {
    expect(resolveStep).toMatch(/\[ "\$ci_conclusion" != "success" \]/);
    expect(resolveStep).not.toMatch(/ci_conclusion" = "(failure|cancelled|skipped)/);
  });

  it("refuses a run whose head sha differs from the release sha", () => {
    expect(resolveStep).toMatch(/\[ "\$head_sha" != "\$RELEASE_SHA" \]/);
  });

  it("refuses a run that is not a run of the CI workflow", () => {
    expect(resolveStep).toMatch(/\.path/);
    expect(resolveStep).toMatch(/\.github\/workflows\/ci\.yml/);
    expect(resolveStep).toMatch(/\[ "\$workflow_path" != "\.github\/workflows\/ci\.yml" \]/);
  });

  it("refuses a run that has no job named CI", () => {
    expect(resolveStep).toMatch(/title=Checks not found/);
    expect(resolveStep).toMatch(/missing/);
  });

  it("waits a bounded time for an unfinished CI job and then refuses", () => {
    expect(resolveStep).toMatch(/attempt/);
    expect(resolveStep).toMatch(/-ge 12/);
    expect(resolveStep).toMatch(/sleep 10/);
    expect(resolveStep).toMatch(/title=Checks not finished/);
  });

  it("reaches its verdict from the run's recorded results only", () => {
    expect(resolveStep).not.toMatch(/\bdate\b/);
    expect(resolveStep).not.toMatch(/updated_at|run_started_at|created_at/);
  });

  it("names the run and the reason when the run cannot be read", () => {
    expect(resolveStep).toMatch(/title=Run cannot be read::Run \$run_id could not be read/);
    expect(resolveStep).toMatch(
      /title=Checks cannot be read::The jobs of run \$run_id could not be read/,
    );
  });

  it("keeps naming the CI job the way the job reader matches it", () => {
    expect(ciJobs.get("ci")).toMatch(/^\s+name: CI\s*$/m);
  });

  it("keeps resolving the newest successful push run when no run id is given", () => {
    expect(resolveStep).toMatch(/\[ -z "\$run_id" \]/);
    expect(resolveStep).toMatch(/actions\/workflows\/ci\.yml\/runs/);
    expect(resolveStep).toMatch(/-f event=push -f status=success/);
    expect(resolveStep).toMatch(/title=No checked run found/);
  });

  it("refuses a supplied run that was not started by a push", () => {
    expect(resolveStep).toMatch(/--jq '\[\.head_sha, \.path, \.event\] \| @tsv'/);
    const refusal = resolveStep.indexOf("title=Run was not started by a push");
    expect(refusal).toBeGreaterThanOrEqual(0);
    expect(refusal).toBeLessThan(resolveStep.indexOf("/jobs"));
  });

  it("reaches the shell with the dispatched run id only through env, as digits", () => {
    const block = around(deployJob, "Resolve the CI run that checked this revision", 0, 1800);
    expect(block).toMatch(/SOURCE_RUN_ID: \$\{\{\s*inputs\.source_run_id\s*\}\}/);
    expect(block).not.toMatch(/run_id="\$\{\{/);
    expect(block).toMatch(/\*\[!0-9\]\*\)/);
  });

  it("grants the token permission to read another workflow run's artefact", () => {
    expect(deployJobs.get("deploy")).toBeDefined();
    expect(deployLines.join("\n")).toMatch(/actions: read/);
  });

  it("drops the site's lockfile from the Node cache path", () => {
    expect(deployLines.join("\n")).not.toMatch(/projects\/marketing\/package-lock\.json/);
  });
});
