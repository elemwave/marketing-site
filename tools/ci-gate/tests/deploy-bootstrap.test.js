import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readRepoFile } from "./sh.js";

// tools/ has no node_modules of its own, so the YAML parser comes from the
// marketing workspace, which declares it as a development dependency.
const { parse } = createRequire(path.join(ROOT, "projects/marketing/package.json"))("yaml");

/**
 * What a parsed workflow says, wherever it says it: every `run` script with its
 * whitespace collapsed (so a folded or wrapped scalar reads as one command line),
 * and every other key and string value, such as an `env` variable and its value.
 * Comments never reach the parser's output.
 */
function workflowContent(text) {
  const scripts = [];
  const names = [];
  const visit = (node, key) => {
    if (Array.isArray(node)) {
      node.forEach((item) => visit(item, key));
    } else if (node !== null && typeof node === "object") {
      for (const [name, value] of Object.entries(node)) {
        names.push(name);
        visit(value, name);
      }
    } else if (typeof node === "string") {
      (key === "run" ? scripts : names).push(node.replace(/\s+/g, " ").trim());
    }
  };
  visit(parse(text), undefined);
  return { scripts, names };
}

const bootstrapsCdk = ({ scripts }) => scripts.some((script) => /\bcdk bootstrap\b/.test(script));
const namesCertificateRegion = ({ scripts, names }) =>
  [...scripts, ...names].some((value) => /CERTIFICATE_REGION|us-east-1/.test(value));

// Bootstrapping is an operator's step (infra/README.md, First-time setup): the
// deploy role's documented policy grants no CloudFormation access and nothing
// in us-east-1, so the workflow must not bootstrap either region.
describe("deploy.yml runs CDK only within the deploy role’s documented policy", () => {
  const content = workflowContent(readRepoFile(".github/workflows/deploy.yml"));

  it("deploys the site stack with the CDK CLI", () => {
    expect(content.scripts.some((script) => /\bcdk deploy\b/.test(script))).toBe(true);
  });

  it("runs no cdk bootstrap", () => {
    expect(bootstrapsCdk(content)).toBe(false);
  });

  it("names no certificate region, as it works in eu-west-1 alone", () => {
    expect(namesCertificateRegion(content)).toBe(false);
  });
});

describe("the deploy.yml checks see what a YAML parser reads, not what a line holds", () => {
  const workflow = (step) => `jobs:\n  deploy:\n    steps:\n${step}`;

  it("finds a bootstrap folded across the lines of a scalar", () => {
    const folded = workflow(
      '      - run: >-\n          npx cdk\n          bootstrap "aws://1/eu-west-1"\n',
    );
    expect(bootstrapsCdk(workflowContent(folded))).toBe(true);
  });

  it("finds a region named by an env key or its value, however it is written", () => {
    const key = workflow(
      "      - run: true\n        env:\n          CERTIFICATE_REGION: eu-west-1\n",
    );
    const value = workflow('      - run: true\n        env:\n          REGION: "us-east-1"\n');
    expect(namesCertificateRegion(workflowContent(key))).toBe(true);
    expect(namesCertificateRegion(workflowContent(value))).toBe(true);
  });

  it("ignores a comment that mentions either", () => {
    const commented = workflow(
      "      # cdk bootstrap, CERTIFICATE_REGION, us-east-1\n      - run: npx cdk deploy\n",
    );
    const content = workflowContent(commented);
    expect(bootstrapsCdk(content)).toBe(false);
    expect(namesCertificateRegion(content)).toBe(false);
  });
});
