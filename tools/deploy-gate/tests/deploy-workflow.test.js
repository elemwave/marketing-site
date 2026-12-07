import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, executableLines, readRepoFile, sh } from "../../ci-gate/tests/sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

function workflowJobs(lines) {
  const jobs = [];
  let inJobs = false;
  for (const line of lines) {
    if (/^jobs:\s*$/.test(line)) {
      inJobs = true;
      continue;
    }
    if (!inJobs) continue;
    const key = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (key) {
      jobs.push({ name: key[1], lines: [] });
      continue;
    }
    jobs.at(-1)?.lines.push(line);
  }
  return jobs.map(({ name, lines: body }) => ({ name, text: body.join("\n"), lines: body }));
}

function jobSteps(jobLines) {
  const steps = [];
  let current = null;
  for (const line of jobLines) {
    if (/^ {6}- (?:name|uses):/.test(line)) {
      current = [line];
      steps.push(current);
      continue;
    }
    current?.push(line);
  }
  return steps.map((body) => body.join("\n"));
}

describe("the Deploy workflow gate", () => {
  const deployLines = executableLines(readRepoFile(".github/workflows/deploy.yml"));
  const deployText = deployLines.join("\n");
  const deployJobs = workflowJobs(deployLines);
  const deployJob = deployJobs.find((job) => job.name === "deploy");
  const steps = jobSteps(deployJob?.lines ?? []);

  it("reads the publication workflow it is meant to check", () => {
    expect(deployJob).toBeDefined();
    expect(steps.length).toBeGreaterThanOrEqual(3);
  });

  it("grants nothing at workflow level, so the deploy job alone holds the token permissions its steps use", () => {
    const workflow = parse(readRepoFile(".github/workflows/deploy.yml"));
    expect(workflow.permissions).toEqual({});
    expect(workflow.jobs.deploy.permissions).toEqual({
      "id-token": "write",
      contents: "read",
      actions: "read",
    });
  });

  it("does not attach a GitHub environment to the publication job", () => {
    expect(deployJob.text).not.toMatch(/^ {4}environment:/m);
  });

  it("still names the published revision from the optional input or the dispatched commit", () => {
    expect(deployText).toMatch(/RELEASE_SHA: \${{ inputs\.target_sha \|\| github\.sha }}/);
  });

  it("checks out the dispatched commit with full history before running the publication gate", () => {
    const trustedCheckout = steps.findIndex(
      (step) =>
        /actions\/checkout@/.test(step) &&
        /ref: \${{ github\.sha }}/.test(step) &&
        /fetch-depth: 0/.test(step),
    );
    const gate = steps.findIndex((step) => /scripts\/verify-publishable-revision\.sh/.test(step));

    expect(trustedCheckout).toBeGreaterThanOrEqual(0);
    expect(gate).toBeGreaterThan(trustedCheckout);
  });

  it("runs the publication gate before Node is set up and before the named revision is checked out", () => {
    const gate = steps.findIndex((step) => /scripts\/verify-publishable-revision\.sh/.test(step));
    const setupNode = steps.findIndex((step) => /actions\/setup-node@/.test(step));
    const namedCheckout = steps.findIndex(
      (step) =>
        /actions\/checkout@/.test(step) &&
        (/ref: \${{ env\.RELEASE_SHA }}/.test(step) ||
          /ref: \${{ inputs\.target_sha }}/.test(step)),
    );

    expect(gate).toBeGreaterThanOrEqual(0);
    expect(setupNode).toBeGreaterThan(gate);
    expect(namedCheckout).toBeGreaterThan(gate);
  });

  it("gives the gate the named revision and the dispatched branch only", () => {
    const gate = steps.find((step) => /scripts\/verify-publishable-revision\.sh/.test(step));

    expect(gate).toBeDefined();
    expect(gate).toMatch(/verify-publishable-revision\.sh/);
    expect(gate).toMatch(/github\.ref_name|GITHUB_REF_NAME/);
    expect(gate).toMatch(/RELEASE_SHA|inputs\.target_sha|github\.sha/);
    expect(gate).not.toMatch(/GH_TOKEN/);
  });

  it("keeps the reason check as the first step and environment selection as the second", () => {
    expect(steps[0]).toMatch(/name: Require a reason for a publication\n/);
    expect(steps[1]).toMatch(/name: Select the environment for this branch\n/);
  });

  const workflow = parse(readRepoFile(".github/workflows/deploy.yml"));
  const reasonStep = (workflow.jobs?.deploy?.steps ?? []).find(
    (step) => step.name === "Require a reason for a publication",
  );

  it("declares an optional string reason input and names a publish run and a record run by reason, revision and environment", () => {
    const reason = workflow.on?.workflow_dispatch?.inputs?.reason;
    expect(reason).toMatchObject({ type: "string", required: false });
    expect(reason.description).toMatch(/required to publish by hand/);
    const runName = workflow["run-name"] ?? "";
    const environment =
      "github.ref_name == 'main' && 'production' || github.ref_name == 'staging' && 'staging' || github.ref_name";
    const revision = "inputs.target_sha || github.sha";
    expect(runName).toContain(
      `inputs.mode == 'record' && format('Record {0} as not published to {1}', ${revision}, ${environment})`,
    );
    expect(runName).toContain(
      `format('{0} · {1} to {2}', inputs.reason, ${revision}, ${environment})`,
    );
  });

  // Runs the reason check's own script in an empty directory, the reason
  // reaching it only through the environment, as the step's `env` hands it on.
  function runReasonCheck(reason) {
    const dir = mkdtempSync(path.join(tmpdir(), "deploy-reason-"));
    const result = sh(reasonStep?.run ?? "exit 99", { cwd: dir, env: { REASON: reason } });
    return { ...result, output: `${result.stdout}${result.stderr}`, dir };
  }

  it("the reason check judges each reason of a table: an empty or space-only reason is refused saying a reason is required, a hostile reason runs nothing and no file appears, and an ordinary reason is accepted without being echoed", () => {
    expect(reasonStep).toMatchObject({
      if: "${{ inputs.mode == 'publish' }}",
      env: { REASON: "${{ inputs.reason }}" },
    });
    expect(reasonStep.run).not.toContain("${{");
    for (const reason of ["", "   ", " \t \n "]) {
      const run = runReasonCheck(reason);
      expect(run.status).not.toBe(0);
      expect(run.stdout).toMatch(/^::error title=Reason required::/m);
    }
    for (const reason of [
      "$(touch x)",
      "`touch y`",
      "first line\ntouch z",
      "Republish after the cache incident",
    ]) {
      const run = runReasonCheck(reason);
      expect(run.status).toBe(0);
      expect(run.output).not.toContain(reason.split("\n")[0]);
      expect(["x", "y", "z"].filter((name) => existsSync(path.join(run.dir, name)))).toEqual([]);
    }
  });

  it("a publish run with no reason takes a concurrency group of its own, and a run with a reason keeps the shared group", () => {
    const { group, "cancel-in-progress": cancelInProgress } = workflow.concurrency ?? {};
    expect(group).toBe(
      "deploy-${{ github.ref_name }}-${{ inputs.mode }}${{ inputs.mode == 'record' && format('-{0}', inputs.target_sha) || '' }}${{ inputs.mode == 'publish' && inputs.reason == '' && format('-refused-{0}', github.run_id) || '' }}",
    );
    expect(cancelInProgress).toBe("${{ github.ref_name != 'main' }}");
  });

  // A page left open across a publication still asks for its own release's
  // fingerprinted files, so no command of any step may remove one. Each command
  // of a step's script is read from the parsed workflow, its continued lines
  // joined and its comment lines dropped, and a command that deletes is judged
  // by the bucket paths it names. A deleting command whose target cannot be
  // read as a path of `$SITE_BUCKET` (another variable, an `s3api` call) is
  // judged a removal, because it cannot be shown to leave the prefix alone.
  const FINGERPRINTED_PREFIX = "_next/static";

  function s3Commands(script) {
    return script
      .replace(/\\\n\s*/g, " ")
      .split("\n")
      .map((line) => line.trim().replace(/ {2,}/g, " "))
      .filter((line) => /^aws s3(api)? /.test(line));
  }

  function removesFingerprintedFiles(command) {
    const deletes =
      /^aws s3 rm\b/.test(command) ||
      /^aws s3api delete-objects?\b/.test(command) ||
      /\s--delete\b/.test(command);
    if (!deletes) return false;
    const targets =
      command
        .replaceAll("${SITE_BUCKET}", "$SITE_BUCKET")
        .replaceAll('"', "")
        .match(/s3:\/\/\S+/g) ?? [];
    if (/^aws s3api /.test(command) || targets.length === 0) return true;
    const spared = command.includes(`--exclude "${FINGERPRINTED_PREFIX}/*"`);
    return targets.some((target) => {
      const match = /^s3:\/\/\$SITE_BUCKET(?:\/(.*))?$/.exec(target);
      if (!match) return true;
      const key = match[1] ?? "";
      if (key.startsWith(`${FINGERPRINTED_PREFIX}/`) || key === FINGERPRINTED_PREFIX) return true;
      return !spared && (key === "" || FINGERPRINTED_PREFIX.startsWith(key.replace(/\/$/, "")));
    });
  }

  it("no step removes a fingerprinted file that is already published", () => {
    const commands = Object.values(workflow.jobs ?? {}).flatMap((job) =>
      (job.steps ?? []).flatMap((step) => s3Commands(step.run ?? "")),
    );
    expect(commands.length).toBeGreaterThanOrEqual(3);
    expect(commands.filter(removesFingerprintedFiles)).toEqual([]);
  });

  it("the keeping rule judges each way of removing a fingerprinted file, whatever the spelling of the bucket", () => {
    const removals = [
      'aws s3 sync out/_next/static "s3://$SITE_BUCKET/_next/static" --delete',
      'aws s3 sync out "s3://${SITE_BUCKET}" --delete --exclude "images/*"',
      "aws s3 sync out s3://$SITE_BUCKET/ --delete",
      'aws s3 sync out "s3://$SITE_BUCKET/_next" --delete',
      'aws s3 rm "s3://$SITE_BUCKET" --recursive',
      'aws s3 rm "s3://${SITE_BUCKET}/_next/static/chunks" --recursive',
      'aws s3api delete-object --bucket "$SITE_BUCKET" --key _next/static/a.js',
      'aws s3 sync out "s3://$OTHER_BUCKET" --delete',
    ];
    const keeps = [
      'aws s3 sync out/_next/static "s3://$SITE_BUCKET/_next/static" --cache-control "x"',
      'aws s3 sync out "s3://$SITE_BUCKET" --delete --exclude "_next/static/*" --exclude "images/*"',
      'aws s3 sync out "s3://${SITE_BUCKET}" --delete --exclude "_next/static/*"',
      'aws s3 sync out/images "s3://$SITE_BUCKET/images" --delete',
      'aws s3 rm "s3://$SITE_BUCKET/images/old.png"',
    ];
    expect(removals.filter((command) => !removesFingerprintedFiles(command))).toEqual([]);
    expect(keeps.filter(removesFingerprintedFiles)).toEqual([]);
    expect(
      s3Commands('# aws s3 rm s3://x\n  aws s3 sync a \\\n    "s3://$SITE_BUCKET" --delete'),
    ).toEqual(['aws s3 sync a "s3://$SITE_BUCKET" --delete']);
  });

  // Stale files go only after the new pages are served and the cache refreshed:
  // the uploads delete nothing, and one size-only pass afterwards deletes what
  // the new publication does not hold, outside the fingerprinted prefix.
  const REMOVAL_STEP = "Remove files the new publication does not hold";
  const deploySteps = workflow.jobs?.deploy?.steps ?? [];
  const stepIndex = (name) => deploySteps.findIndex((step) => step.name === name);
  const removalStep = deploySteps.find((step) => step.name === REMOVAL_STEP);

  it("removes unpublished files after the cache refresh and before the live check", () => {
    const refresh = stepIndex("Refresh the CloudFront cache");
    const removal = stepIndex(REMOVAL_STEP);
    expect(refresh).toBeGreaterThanOrEqual(0);
    expect(removal).toBeGreaterThan(refresh);
    expect(removal).toBeLessThan(stepIndex("Observe the live environment"));
  });

  it("runs one size-only sync that deletes, sparing only the fingerprinted prefix, on the checked export and the site bucket", () => {
    const deleting = deploySteps
      .filter((step) => /--delete\b/.test(step.run ?? ""))
      .map((step) => step.name);
    expect(deleting).toEqual([REMOVAL_STEP]);
    const commands = s3Commands(removalStep?.run ?? "");
    expect(commands).toHaveLength(1);
    const [command] = commands;
    expect(command).toMatch(/^aws s3 sync projects\/marketing\/out "s3:\/\/\$SITE_BUCKET" /);
    for (const flag of ["--delete", "--size-only", "--no-progress"]) {
      expect(command.split(" ")).toContain(flag);
    }
    expect(command.match(/--exclude \S+/g)).toEqual(['--exclude "_next/static/*"']);
    expect(command).not.toMatch(/--cache-control/);
  });

  // Runs the removal step's own script under `set -e`, as GitHub's default
  // `bash -e` would, with a stand-in `aws` that prints `output` and exits
  // `exit`. It proves the script's own logic, not the real CLI's log format.
  function runRemovalPass({ output = "", exit = 0 } = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), "deploy-removal-"));
    const bin = path.join(dir, "bin");
    const runnerTemp = path.join(dir, "runner-temp");
    mkdirSync(bin);
    mkdirSync(runnerTemp);
    const outputFile = path.join(dir, "aws-output");
    writeFileSync(outputFile, output);
    writeFileSync(
      path.join(bin, "aws"),
      `#!/bin/sh\ncat ${JSON.stringify(outputFile)}\nexit ${exit}\n`,
      { mode: 0o755 },
    );
    const result = sh(`set -e\n${removalStep?.run ?? "exit 99"}`, {
      cwd: dir,
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        SITE_BUCKET: "stand-in-bucket",
        RUNNER_TEMP: runnerTemp,
      },
    });
    return { ...result, output: `${result.stdout}${result.stderr}` };
  }

  it("fails the job when the removal pass fails or transfers a file, and passes when it only deletes", () => {
    expect(removalStep).toBeDefined();
    expect(removalStep["continue-on-error"]).toBeUndefined();
    expect(removalStep.shell).toBeUndefined();
    expect(removalStep.run).not.toMatch(/set \+e|\|\||;/);
    const [command] = s3Commands(removalStep.run);
    expect(command).toMatch(/^aws s3 sync /);
    expect(command).not.toMatch(/\|/);

    expect(runRemovalPass({ exit: 1 }).status).not.toBe(0);

    const deletes = runRemovalPass({ output: "delete: s3://bucket/old\n" });
    expect(deletes.status).toBe(0);
    expect(deletes.output).toContain("delete: s3://bucket/old");

    for (const output of [
      "upload: out/index.html to s3://bucket/index.html\n",
      "Completed 1.0 KiB/1.0 KiB (1 KiB/s) with 1 file(s) remaining\rupload: out/index.html to s3://bucket/index.html\n",
      "copy: s3://bucket/a.html to s3://bucket/b.html\n",
    ]) {
      const transfers = runRemovalPass({ output });
      expect(transfers.status).not.toBe(0);
      expect(transfers.output).toContain("Removal pass transferred files");
      expect(transfers.output).toContain(output.trim().split("\r").at(-1));
    }
  });

  // The first refresh runs before the removal pass, so an edge may fetch a file
  // in the moment before it is deleted and keep it for the cache's lifetime.
  // When the pass deleted anything, the cached copies are refreshed once more,
  // before the live site is observed.
  const SECOND_REFRESH_STEP = "Refresh the cached copies again after files were removed";
  const secondRefreshStep = deploySteps.find((step) => step.name === SECOND_REFRESH_STEP);

  it("refreshes the cached copies again straight after the removal pass and before the live check", () => {
    const removal = stepIndex(REMOVAL_STEP);
    const again = stepIndex(SECOND_REFRESH_STEP);
    expect(removal).toBeGreaterThanOrEqual(0);
    expect(again).toBe(removal + 1);
    expect(again).toBeLessThan(stepIndex("Observe the live environment"));
    expect(secondRefreshStep["if"]).toBe(removalStep["if"]);
    expect(secondRefreshStep["continue-on-error"]).toBeUndefined();
  });

  // Runs the second refresh step's own script under `set -e` against the removal
  // pass's log, with a stand-in `aws` that records every call and answers the
  // invalidation's id.
  function runSecondRefresh({ log }) {
    const dir = mkdtempSync(path.join(tmpdir(), "deploy-second-refresh-"));
    const bin = path.join(dir, "bin");
    const runnerTemp = path.join(dir, "runner-temp");
    mkdirSync(bin);
    mkdirSync(runnerTemp);
    if (log !== undefined) writeFileSync(path.join(runnerTemp, "removal-pass.log"), log);
    const calls = path.join(dir, "aws-calls");
    writeFileSync(
      path.join(bin, "aws"),
      `#!/bin/sh\necho "$*" >> ${JSON.stringify(calls)}\n` +
        `case "$2" in create-invalidation) echo INVALIDATION-ID;; esac\n`,
      { mode: 0o755 },
    );
    const result = sh(`set -e\n${secondRefreshStep?.run ?? "exit 99"}`, {
      cwd: dir,
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        DISTRIBUTION_ID: "DIST",
        RUNNER_TEMP: runnerTemp,
      },
    });
    return {
      ...result,
      calls: existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n") : [],
    };
  }

  it("invalidates everything and waits for it when the removal pass deleted a file", () => {
    expect(secondRefreshStep).toBeDefined();
    for (const log of [
      "delete: s3://bucket/old.html\n",
      "Completed 1 KiB\rdelete: s3://bucket/old.html\n",
    ]) {
      const result = runSecondRefresh({ log });
      expect(result.status).toBe(0);
      expect(result.calls).toEqual([
        "cloudfront create-invalidation --distribution-id DIST --paths /* --query Invalidation.Id --output text",
        "cloudfront wait invalidation-completed --distribution-id DIST --id INVALIDATION-ID",
      ]);
    }
  });

  it("refreshes nothing when the removal pass deleted nothing", () => {
    for (const log of ["", "upload-looking text: delete: not at line start\n"]) {
      const result = runSecondRefresh({ log });
      expect(result.status).toBe(0);
      expect(result.calls).toEqual([]);
    }
  });

  it("fails rather than skipping the refresh when the removal pass left no log", () => {
    expect(runSecondRefresh({}).status).not.toBe(0);
  });

  // Workflow logs of this repository are public. The edge function carries the
  // staging pair joined and encoded, so that form is hidden as well as each
  // value. The step's script runs under `set -e` with a stand-in `aws` that
  // answers by parameter name; its output and its `GITHUB_ENV` writes go to one
  // transcript, so their order can be read.
  describe("the staging credentials", () => {
    const USER = "jö admin:ops@site";
    const PASSWORD = "pä ss:wörd@1";
    const credentialsStep = deploySteps.find(
      (step) => step.name === "Read the staging credentials from Parameter Store",
    );

    function runCredentialsRead({ failPassword = false } = {}) {
      const dir = mkdtempSync(path.join(tmpdir(), "deploy-credentials-"));
      const bin = path.join(dir, "bin");
      mkdirSync(bin);
      writeFileSync(
        path.join(bin, "aws"),
        `#!/bin/sh
while [ "$#" -gt 0 ]; do [ "$1" = --name ] && name="$2"; shift; done
case "$name" in
  user-parameter) printf '%s\\n' "$STAND_IN_USER" ;;
  password-parameter) [ -z "$STAND_IN_FAIL" ] || exit 254; printf '%s\\n' "$STAND_IN_PASSWORD" ;;
  *) exit 2 ;;
esac
`,
        { mode: 0o755 },
      );
      const transcript = path.join(dir, "transcript");
      const result = sh(`exec >> "$GITHUB_ENV"\nset -e\n${credentialsStep?.run ?? "exit 99"}`, {
        cwd: dir,
        env: {
          PATH: `${bin}:${process.env.PATH}`,
          GITHUB_ENV: transcript,
          BASIC_AUTH_USERNAME_PARAMETER: "user-parameter",
          BASIC_AUTH_PASSWORD_PARAMETER: "password-parameter",
          STAND_IN_USER: USER,
          STAND_IN_PASSWORD: PASSWORD,
          STAND_IN_FAIL: failPassword ? "1" : "",
        },
      });
      const lines = existsSync(transcript) ? readFileSync(transcript, "utf8").split("\n") : [];
      return { ...result, lines };
    }
    const isMask = (line) => line.startsWith("::add-mask::");
    const isWrite = (line) => /^STAGING_BASIC_AUTH_(USER|PASSWORD)=/.test(line);

    it("hides the user name, the password and the pair encoded as the edge function carries it", () => {
      const run = runCredentialsRead();
      expect(run.status).toBe(0);
      expect(run.lines.filter(isMask)).toEqual([
        `::add-mask::${USER}`,
        `::add-mask::${PASSWORD}`,
        `::add-mask::${Buffer.from(`${USER}:${PASSWORD}`).toString("base64")}`,
      ]);
    });

    it("hides all three before either value is written to the environment, and writes neither when a read fails", () => {
      const { lines } = runCredentialsRead();
      const lastMask = lines.findLastIndex(isMask);
      expect(lines.filter(isMask)).toHaveLength(3);
      expect(lines.filter(isWrite)).toHaveLength(2);
      expect(lastMask).toBeLessThan(lines.findIndex(isWrite));

      const failed = runCredentialsRead({ failPassword: true });
      expect(failed.status).not.toBe(0);
      expect(failed.lines.filter(isWrite)).toEqual([]);
    });
  });

  // Every publication leaves one record in its run's summary, however it ended.
  // The step's script runs with the values its `env` and the job hand it, as a
  // dry reading: nothing is published.
  describe("the publication record", () => {
    const recordStep = deploySteps.find((step) => step.name === "Record the publication");
    const REVISION = "a".repeat(40);
    const SECRETS = {
      STAGING_BASIC_AUTH_USER: "sentinel-user",
      STAGING_BASIC_AUTH_PASSWORD: "sentinel-password",
      BASIC_AUTH_USERNAME_PARAMETER: "/sentinel/username-parameter",
      BASIC_AUTH_PASSWORD_PARAMETER: "/sentinel/password-parameter",
    };
    const encodedPair = Buffer.from("sentinel-user:sentinel-password").toString("base64");
    const started = { STARTED_BY: "octo-person", EVENT: "workflow_dispatch", MODE: "publish" };

    it.each([
      {
        label: "succeeded",
        env: {
          ...started,
          ENVIRONMENT: "staging",
          RELEASE_SHA: REVISION,
          SOURCE_RUN_ID: "4242",
          JOB_STATUS: "success",
          SITE_URL: "https://staging.example.test",
        },
        present: [
          "Started by: octo-person",
          "Event: workflow_dispatch",
          "Mode: publish",
          "Environment: staging",
          `Revision: ${REVISION}`,
          "CI run: 4242",
          "Outcome: succeeded",
          "Published at: https://staging.example.test",
        ],
        absent: [],
      },
      {
        label: "failed before an environment or a CI run, naming a short revision",
        env: { ...started, ENVIRONMENT: "", RELEASE_SHA: REVISION.slice(1), SOURCE_RUN_ID: "" },
        status: "failure",
        present: [
          "Started by: octo-person",
          "Revision: the named revision was not of the accepted shape",
          "Environment: none",
          "CI run: none",
          "Outcome: failed",
        ],
        absent: ["Published at", REVISION.slice(1)],
      },
      {
        label: "cancelled",
        env: { ...started, ENVIRONMENT: "staging", RELEASE_SHA: REVISION, SOURCE_RUN_ID: "4242" },
        status: "cancelled",
        present: ["Environment: staging", `Revision: ${REVISION}`, "Outcome: cancelled"],
        absent: ["Published at", "Outcome: failed"],
      },
      {
        label: "a revision of another shape, beside the credentials",
        env: { ...started, ...SECRETS, ENVIRONMENT: "staging", RELEASE_SHA: "abc $(touch pwned)" },
        status: "failure",
        present: ["Revision: the named revision was not of the accepted shape"],
        absent: ["abc", "pwned", encodedPair, ...Object.values(SECRETS)],
      },
    ])("writes one record for each way a publication can end ($label)", (row) => {
      expect(recordStep).toBeDefined();
      const dir = mkdtempSync(path.join(tmpdir(), "deploy-record-"));
      const summaryFile = path.join(dir, "summary.md");
      const env = { SOURCE_RUN_ID: "", SITE_URL: "", JOB_STATUS: row.status, ...row.env };
      const result = sh(recordStep.run, {
        cwd: dir,
        env: { ...env, GITHUB_STEP_SUMMARY: summaryFile },
      });
      expect(result.status).toBe(0);
      const summary = readFileSync(summaryFile, "utf8");
      expect(summary.match(/^### Publication record$/gm)).toHaveLength(1);
      for (const line of row.present) expect(summary).toContain(`- ${line}\n`);
      for (const text of row.absent) expect(summary).not.toContain(text);
      expect(existsSync(path.join(dir, "pwned"))).toBe(false);
    });
  });

  // The live check imports Playwright, but the job publishes the checked export
  // without the site's dependencies. So Playwright alone is installed beside the
  // script, at the version the site's lockfile pins, and the browser is the one
  // that Playwright drives rather than one for whatever npx would fetch.
  describe("the live-publication browser", () => {
    const indexOf = (pattern) => steps.findIndex((step) => pattern.test(step));
    const browserIndex = indexOf(/name: Install the live-publication browser\n/);
    const browserStep = steps[browserIndex] ?? "";

    it("runs before the live environment is observed", () => {
      expect(browserIndex).toBeGreaterThanOrEqual(0);
      expect(indexOf(/name: Observe the live environment\n/)).toBeGreaterThan(browserIndex);
    });

    it("installs only Playwright, at the site lockfile's version, beside the live check", () => {
      expect(browserStep).toMatch(/package-lock\.json/);
      expect(browserStep).toMatch(/node_modules\/playwright/);
      expect(browserStep).toMatch(
        /npm install --no-save --no-package-lock[^\n]* --ignore-scripts[^\n]* --prefix scripts "playwright@\$version"/,
      );
    });

    it("installs the browser through that Playwright, not through npx", () => {
      expect(browserStep).toMatch(
        /scripts\/node_modules\/\.bin\/playwright install --with-deps chromium/,
      );
      expect(browserStep).not.toMatch(/npx playwright/);
    });

    // The install needs nothing from the cloud, so it runs before the role is
    // taken, and nothing is installed while the role's credentials are held.
    it("installs the live-publication browser before it takes the cloud role", () => {
      const browser = stepIndex("Install the live-publication browser");
      expect(browser).toBeGreaterThanOrEqual(0);
      expect(browser).toBeGreaterThan(stepIndex("Install infrastructure dependencies"));
      expect(browser).toBeLessThan(stepIndex("Assume the deployment role"));
    });

    it("installs nothing between taking the cloud role and observing the live environment", () => {
      const role = stepIndex("Assume the deployment role");
      const observe = stepIndex("Observe the live environment");
      expect(role).toBeGreaterThanOrEqual(0);
      expect(observe).toBeGreaterThan(role);
      const installers = deploySteps
        .slice(role + 1, observe)
        .filter((step) =>
          /npm ci|npm install|playwright install|apt-get|pip install/.test(step.run ?? ""),
        )
        .map((step) => step.name);
      expect(installers).toEqual([]);
    });
  });

  it("keys the npm cache on the infrastructure's lock file and the manifest beside it", () => {
    const setUpNode = (
      parse(readRepoFile(".github/workflows/deploy.yml")).jobs?.deploy?.steps ?? []
    ).find((step) => step.name === "Set up Node.js");
    expect(setUpNode?.with?.cache).toBe("npm");
    expect(
      String(setUpNode?.with?.["cache-dependency-path"] ?? "")
        .trim()
        .split("\n"),
    ).toEqual(["infra/package-lock.json", "infra/package.json"]);
  });
});

describe("the CI dispatch of Deploy", () => {
  const ciLines = executableLines(readRepoFile(".github/workflows/ci.yml"));
  const ciJobs = workflowJobs(ciLines);
  const dispatch = ciJobs.find((job) => job.name === "dispatch-deploy");

  it("still dispatches Deploy only after the aggregator CI job on staging or main", () => {
    expect(dispatch).toBeDefined();
    expect(dispatch.text).toMatch(/needs:\s*\[ci\]/);
    expect(dispatch.text).toMatch(
      /if: github\.event_name == 'push' && \(github\.ref == 'refs\/heads\/staging' \|\| github\.ref == 'refs\/heads\/main'\)/,
    );
  });

  const RUN_ID = "4242";
  const VERIFIED = "a".repeat(40);
  const NEWER = "b".repeat(40);
  const REPO = "elemwave/marketing-site";
  const TITLE = "[EWM-1] feat(home): publish the new hero";
  const dispatchStep = (
    parse(readRepoFile(".github/workflows/ci.yml")).jobs?.["dispatch-deploy"]?.steps ?? []
  ).find((step) => step.name === "Dispatch the Deploy workflow");
  const dispatchScript = (dispatchStep?.run ?? "").replaceAll("${{ github.run_id }}", RUN_ID);

  // Runs the step's own script with a stand-in `gh` that logs every call and
  // answers `gh api` with `tip`, or fails it with `apiExit`.
  function runDispatch({ branch = "main", tip = VERIFIED, apiExit = 0, message = TITLE } = {}) {
    const dir = mkdtempSync(path.join(tmpdir(), "dispatch-deploy-"));
    const bin = path.join(dir, "bin");
    mkdirSync(bin);
    const ghLog = path.join(dir, "gh.log");
    const summary = path.join(dir, "summary.md");
    const answer =
      apiExit === 0
        ? `printf '%s' ${JSON.stringify(tip)}`
        : `echo 'HTTP 502: Bad Gateway' >&2; exit ${apiExit}`;
    writeFileSync(
      path.join(bin, "gh"),
      `#!/bin/sh
{
  printf 'ARGS'
  for arg in "$@"; do
    printf '|%s' "$arg"
  done
  printf '\\n'
} >> ${JSON.stringify(ghLog)}
case "$1" in
  api) ${answer} ;;
  *) exit 0 ;;
esac
`,
      { mode: 0o755 },
    );
    const result = sh(dispatchScript, {
      cwd: dir,
      env: {
        COMMIT_MESSAGE: message,
        PATH: `${bin}:${process.env.PATH}`,
        GITHUB_REF_NAME: branch,
        GITHUB_SHA: VERIFIED,
        GITHUB_REPOSITORY: REPO,
        GITHUB_STEP_SUMMARY: summary,
        GH_TOKEN: "stand-in",
      },
    });
    const calls = existsSync(ghLog) ? readFileSync(ghLog, "utf8").trim().split("\n") : [];
    return {
      ...result,
      output: `${result.stdout}${result.stderr}`,
      calls,
      dispatches: calls.filter((call) => call.startsWith("ARGS|workflow|run|")),
      reads: calls.filter((call) => call.startsWith("ARGS|api|")),
      summary: existsSync(summary) ? readFileSync(summary, "utf8") : "",
      dir,
    };
  }

  const dispatchArgs = (branch, reason) =>
    `ARGS|workflow|run|deploy.yml|--repo|${REPO}|--ref|${branch}|-f|target_sha=${VERIFIED}|-f|source_run_id=${RUN_ID}|-f|reason=${reason}`;

  it("reads the dispatch step it runs", () => {
    expect(dispatchScript).toMatch(/gh workflow run deploy\.yml/);
  });

  it("withholds the dispatch on main when the verified revision is not the newest revision of main", () => {
    const run = runDispatch({ tip: NEWER });
    expect(run.status).toBe(0);
    expect(run.dispatches).toEqual([]);
  });

  it("names both revisions and the hand-started Deploy in the notice and the step summary when it withholds", () => {
    const run = runDispatch({ tip: NEWER });
    const notice = run.stdout.split("\n").find((line) => line.startsWith("::notice::"));
    expect(notice).toBeDefined();
    for (const text of [notice, run.summary]) {
      expect(text).toContain(VERIFIED);
      expect(text).toContain(NEWER);
      expect(text).toMatch(/runs the Deploy workflow by hand/);
    }
  });

  it("dispatches on main when the verified revision is the newest revision of main", () => {
    const run = runDispatch({ tip: VERIFIED });
    expect(run.status).toBe(0);
    expect(run.dispatches).toEqual([dispatchArgs("main", TITLE)]);
    expect(run.summary).toContain(`Dispatched Deploy from main for ${VERIFIED}`);
  });

  it("dispatches on staging without reading the newest revision, even when that read would fail", () => {
    const run = runDispatch({ branch: "staging", apiExit: 1 });
    expect(run.status).toBe(0);
    expect(run.reads).toEqual([]);
    expect(run.dispatches).toEqual([dispatchArgs("staging", TITLE)]);
  });

  it("gives the dispatch its reason from a table of commit messages: the first line, the automatic reason when that line is empty or only spaces, and a hostile message unexecuted", () => {
    expect(dispatchStep?.env?.COMMIT_MESSAGE).toBe("${{ github.event.head_commit.message }}");
    expect(dispatchStep?.run).not.toContain("head_commit");
    const automatic = `Automatic publication of ${VERIFIED} after CI`;
    const rows = [
      [`${TITLE}\n\nThe body explains the change.`, TITLE],
      ["", automatic],
      ["   \nA body under an empty title", automatic],
      [
        '$(touch pwned) `touch pwned` "quoted"\ntouch pwned',
        '$(touch pwned) `touch pwned` "quoted"',
      ],
    ];
    for (const [message, reason] of rows) {
      const run = runDispatch({ branch: "staging", message });
      expect(run.status).toBe(0);
      expect(run.dispatches).toEqual([dispatchArgs("staging", reason)]);
      expect(existsSync(path.join(run.dir, "pwned"))).toBe(false);
    }
  });

  it("decides afresh on each run against the newest revision it reads then", () => {
    const first = runDispatch({ tip: NEWER });
    const second = runDispatch({ tip: VERIFIED });
    expect(first.dispatches).toEqual([]);
    expect(second.dispatches).toHaveLength(1);
    expect(second.reads).toEqual([`ARGS|api|repos/${REPO}/commits/main|--jq|.sha`]);
  });

  it("fails on main, naming the read, when the newest revision cannot be read", () => {
    const run = runDispatch({ apiExit: 1 });
    expect(run.status).not.toBe(0);
    expect(run.dispatches).toEqual([]);
    expect(run.stdout).toMatch(
      /^::error::.*newest revision of main could not be read.*HTTP 502: Bad Gateway/m,
    );
  });

  it("fails on main when the newest revision read is empty", () => {
    const run = runDispatch({ tip: "" });
    expect(run.status).not.toBe(0);
    expect(run.dispatches).toEqual([]);
    expect(run.stdout).toMatch(/^::error::.*named no newest revision of main/m);
  });

  it("fails on main, saying no newest revision was named, when the read answers null", () => {
    const run = runDispatch({ tip: "null" });
    expect(run.status).not.toBe(0);
    expect(run.dispatches).toEqual([]);
    expect(run.stdout).toMatch(/^::error::.*named no newest revision of main/m);
    expect(run.stdout).not.toMatch(/not a full revision name/);
  });

  it("fails on main, naming the value, when the newest revision read is not a 40-character hexadecimal name", () => {
    const short = "c".repeat(39);
    const run = runDispatch({ tip: short });
    expect(run.status).not.toBe(0);
    expect(run.dispatches).toEqual([]);
    expect(run.stdout).toMatch(new RegExp(`^::error::.*not a full revision name: '${short}'`, "m"));
  });

  it("fails on main, naming the value, when the newest revision read is 40 characters but not hexadecimal", () => {
    const notHex = "g".repeat(40);
    const run = runDispatch({ tip: notHex });
    expect(run.status).not.toBe(0);
    expect(run.dispatches).toEqual([]);
    expect(run.stdout).toMatch(
      new RegExp(`^::error::.*not a full revision name: '${notHex}'`, "m"),
    );
  });

  it("keeps a production publication waiting for the running one and keeps the revision input that lets a person publish an earlier revision", () => {
    const deployText = executableLines(readRepoFile(".github/workflows/deploy.yml")).join("\n");
    const concurrency = /^concurrency:\n((?: {2}.*\n)+)/m.exec(`${deployText}\n`)?.[1] ?? "";
    expect(concurrency).toContain("cancel-in-progress: ${{ github.ref_name != 'main' }}");
    const inputs = /^ {4}inputs:\n((?: {6,}.*\n)+)/m.exec(`${deployText}\n`)?.[1] ?? "";
    expect(inputs).toMatch(/^ {6}target_sha:/m);
    expect(inputs).toMatch(/^ {6}source_run_id:/m);
  });
});
