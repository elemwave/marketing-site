import { describe, expect, it } from "vitest";
import { executableLines, readRepoFile } from "./sh.js";

/** The workflow's jobs as { name, text }, from its two-space-indented job keys. */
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
  return jobs.map(({ name, lines: body }) => ({ name, text: body.join("\n") }));
}

const AUTHENTICATED_JOBS = [
  "lint",
  "typecheck",
  "shape",
  "audit",
  "security-analysis",
  "test-infrastructure",
  "app",
];
const UNAUTHENTICATED_JOBS = ["runner-target", "ci", "dispatch-deploy"];

describe("CI image pulls authenticate to Amazon ECR Public", () => {
  const text = readRepoFile(".github/workflows/ci.yml");
  const lines = executableLines(text);
  const jobs = workflowJobs(lines);
  const byName = Object.fromEntries(jobs.map((job) => [job.name, job]));

  it("declares the CI images role", () => {
    expect(text).toMatch(
      /CI_IMAGES_ROLE_ARN:\s*arn:aws:iam::663038650422:role\/github-ci-ecr-public-pull\s*$/m,
    );
  });

  it("widens the shared read_only anchor to also grant id-token: write", () => {
    expect(byName.lint.text).toMatch(/permissions:\s*&read_only/);
    expect(byName.lint.text).toMatch(/contents:\s*read/);
    expect(byName.lint.text).toMatch(/id-token:\s*write/);
  });

  /** The job assumes the role and logs in before it pulls images, and logs out as its last step. */
  function expectAuthenticatedPulls(name) {
    const job = byName[name];
    expect(job).toBeDefined();
    expect(job.text).toMatch(/[&*]read_only/);

    const credentialsIndex = job.text.search(/[&*]aws-credentials/);
    const loginIndex = job.text.search(/[&*]ecr-public-login/);
    const imagesIndex = job.text.indexOf("make ci-images");

    expect(credentialsIndex).toBeGreaterThanOrEqual(0);
    expect(loginIndex).toBeGreaterThan(credentialsIndex);
    expect(imagesIndex).toBeGreaterThan(loginIndex);

    const logoutIndex = job.text.search(/[&*]ecr-public-logout/);
    expect(logoutIndex).toBeGreaterThan(imagesIndex);
    // The logout is the job's last step, so no later step runs logged in.
    expect(job.text.lastIndexOf("\n      - ")).toBe(job.text.lastIndexOf("\n", logoutIndex));
  }

  it.each(AUTHENTICATED_JOBS)(
    "authenticates before pulling images in the %s job",
    expectAuthenticatedPulls,
  );

  it("authenticates before pulling images in the format job", () => {
    expectAuthenticatedPulls("format");
  });

  // The other six jobs alias these two steps, so their definitions on `lint`
  // are what every check job runs.
  it("assumes the CI images role in us-east-1", () => {
    const step = /- &aws-credentials\n([\s\S]*?)\n {6}- /.exec(byName.lint.text)?.[1] ?? "";
    expect(step).toMatch(/uses: aws-actions\/configure-aws-credentials@/);
    expect(step).toMatch(/role-to-assume: \$\{\{ env\.CI_IMAGES_ROLE_ARN \}\}/);
    expect(step).toMatch(/aws-region: us-east-1/);
    expect(step).toMatch(/role-duration-seconds: 900/);
  });

  it("logs Docker in to Amazon ECR Public with a us-east-1 password", () => {
    const step = /- &ecr-public-login\n([\s\S]*?)\n {6}- /.exec(byName.lint.text)?.[1] ?? "";
    expect(step).toMatch(
      /aws ecr-public get-login-password --region us-east-1 \| docker login --username AWS --password-stdin public\.ecr\.aws/,
    );
  });

  it("logs Docker out of Amazon ECR Public even when an earlier step failed", () => {
    const step = /- &ecr-public-logout\n([\s\S]*)/.exec(byName.lint.text)?.[1] ?? "";
    expect(step).toMatch(/if: \$\{\{ always\(\) \}\}/);
    expect(step).toMatch(/run: docker logout public\.ecr\.aws/);
  });

  it.each(UNAUTHENTICATED_JOBS)("leaves the %s job without the widened permissions", (name) => {
    const job = byName[name];
    expect(job).toBeDefined();
    expect(job.text).not.toMatch(/id-token: write/);
    expect(job.text).not.toMatch(/\*read_only/);
  });

  it("cancels a closed pull request's runs and skips its jobs", () => {
    expect(text).toMatch(/pull_request:\n(?: {4}#.*\n)* {4}types: \[[^\]]*\bclosed\b[^\]]*\]/);
    expect(byName["runner-target"].text).toMatch(
      /if: \$\{\{ .*github\.event\.action != 'closed' \}\}/,
    );
    expect(byName.ci.text).toMatch(
      /if: \$\{\{ !cancelled\(\) && github\.event\.action != 'closed' \}\}/,
    );
  });
});
