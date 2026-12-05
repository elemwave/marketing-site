import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { evaluateAuditReport } from "../evaluate-audit-report.js";

const braceExpansionAdvisory = "https://github.com/advisories/GHSA-mh99-v99m-4gvg";
const braceExpansionNode = "node_modules/aws-cdk-lib/node_modules/brace-expansion";

/**
 * Shaped after the real `npm audit --json` output captured from
 * `infra/`, so the fixtures stay honest about what npm actually emits.
 */
function reportWithBraceExpansion(severity = "high") {
  return {
    auditReportVersion: 2,
    vulnerabilities: {
      "brace-expansion": {
        name: "brace-expansion",
        severity,
        isDirect: false,
        via: [
          {
            source: 1124334,
            name: "brace-expansion",
            dependency: "brace-expansion",
            title: "brace-expansion: DoS via unbounded expansion length",
            url: braceExpansionAdvisory,
            severity,
            range: "<=5.0.7",
          },
        ],
        effects: [],
        range: "<=5.0.7",
        nodes: [braceExpansionNode],
        fixAvailable: true,
      },
    },
  };
}

function braceExpansionAllowance(overrides = {}) {
  return {
    advisory: braceExpansionAdvisory,
    package: "brace-expansion",
    nodes: [braceExpansionNode],
    expires: "2026-08-15",
    reason: "Bundled inside the aws-cdk-lib tarball and unreachable by overrides.",
    ...overrides,
  };
}

const bracesAdvisory = "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm";

/** A high advisory reached only through development tooling (`eslint-config-next`). */
function reportWithDevelopmentOnlyBraces() {
  return {
    auditReportVersion: 2,
    vulnerabilities: {
      braces: {
        name: "braces",
        severity: "high",
        isDirect: false,
        via: [
          {
            source: 1117000,
            name: "braces",
            dependency: "braces",
            title: "braces: uncontrolled resource consumption",
            url: bracesAdvisory,
            severity: "high",
            range: "<=3.0.3",
          },
        ],
        effects: ["micromatch"],
        range: "<=3.0.3",
        nodes: ["node_modules/braces"],
        fixAvailable: false,
      },
      micromatch: {
        name: "micromatch",
        severity: "high",
        isDirect: false,
        via: ["braces"],
        effects: ["fast-glob"],
        range: "*",
        nodes: ["node_modules/micromatch"],
        fixAvailable: false,
      },
    },
  };
}

function bracesAllowance() {
  return {
    advisory: bracesAdvisory,
    package: "braces",
    nodes: ["node_modules/braces"],
    expires: "2026-11-15",
    reason: "No patched release exists; reached only through eslint-config-next.",
  };
}

describe("evaluateAuditReport", () => {
  it("passes a report with no vulnerabilities at all", () => {
    const result = evaluateAuditReport({
      report: { auditReportVersion: 2, vulnerabilities: {} },
      allowances: [],
      today: "2026-07-26",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("fails a high advisory that no allowance covers", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion(),
      allowances: [],
      today: "2026-07-26",
    });

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]).toMatchObject({
      package: "brace-expansion",
      advisory: braceExpansionAdvisory,
      severity: "high",
      nodes: [braceExpansionNode],
    });
    expect(result.expired).toEqual([]);
    expect(result.unused).toEqual([]);
  });

  it("allows a high advisory covered by an unexpired allowance", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion(),
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("fails a high advisory found only in development tooling, naming package and advisory", () => {
    const result = evaluateAuditReport({
      report: reportWithDevelopmentOnlyBraces(),
      allowances: [],
      today: "2026-10-20",
    });

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0]).toMatchObject({
      package: "braces",
      advisory: bracesAdvisory,
      severity: "high",
    });
  });

  it("passes the same development-only advisory once a current allowance covers it", () => {
    const result = evaluateAuditReport({
      report: reportWithDevelopmentOnlyBraces(),
      allowances: [bracesAllowance()],
      today: "2026-10-20",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("treats the expiry date itself as still covered", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion(),
      allowances: [braceExpansionAllowance({ expires: "2026-10-31" })],
      today: "2026-10-31",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("reports an expired allowance instead of silently covering the advisory", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion(),
      allowances: [braceExpansionAllowance({ expires: "2026-10-31" })],
      today: "2026-11-01",
    });

    expect(result.expired).toHaveLength(1);
    expect(result.expired[0]).toMatchObject({
      advisory: braceExpansionAdvisory,
      package: "brace-expansion",
      expires: "2026-10-31",
    });
    expect(result.failures).toEqual([]);
    expect(result.unused).toEqual([]);
  });

  it("reports an allowance that no longer matches any advisory", () => {
    const result = evaluateAuditReport({
      report: { auditReportVersion: 2, vulnerabilities: {} },
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

    expect(result.unused).toHaveLength(1);
    expect(result.unused[0]).toMatchObject({
      advisory: braceExpansionAdvisory,
      package: "brace-expansion",
    });
    expect(result.failures).toEqual([]);
    expect(result.expired).toEqual([]);
  });

  it("fails when the advisory appears at a dependency path the allowance does not list", () => {
    const report = reportWithBraceExpansion();
    report.vulnerabilities["brace-expansion"].nodes = [
      braceExpansionNode,
      "node_modules/some-other-package/node_modules/brace-expansion",
    ];

    const result = evaluateAuditReport({
      report,
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].nodes).toContain(
      "node_modules/some-other-package/node_modules/brace-expansion",
    );
    expect(result.unused).toEqual([]);
  });

  it("ignores advisories below the high severity threshold", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion("moderate"),
      allowances: [],
      today: "2026-07-26",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("recognises a current allowance for an advisory below the blocking threshold", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion("low"),
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });

  it("reports expiry of an allowance below the blocking threshold", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion("low"),
      allowances: [braceExpansionAllowance({ expires: "2026-10-31" })],
      today: "2026-11-01",
    });

    expect(result.failures).toEqual([]);
    expect(result.unused).toEqual([]);
    expect(result.expired).toHaveLength(1);
    expect(result.expired[0]).toMatchObject({
      advisory: braceExpansionAdvisory,
      severity: "low",
      expires: "2026-10-31",
    });
  });

  it("reports an expired below-threshold allowance when dependency paths change", () => {
    const report = reportWithBraceExpansion("low");
    report.vulnerabilities["brace-expansion"].nodes.push(
      "node_modules/another-parent/node_modules/brace-expansion",
    );

    const result = evaluateAuditReport({
      report,
      allowances: [braceExpansionAllowance({ expires: "2026-10-31" })],
      today: "2026-11-01",
    });

    expect(result.failures).toEqual([]);
    expect(result.unused).toEqual([]);
    expect(result.expired).toHaveLength(1);
    expect(result.expired[0]).toMatchObject({
      advisory: braceExpansionAdvisory,
      severity: "low",
      expires: "2026-10-31",
    });
  });

  it("treats critical advisories the same as high ones", () => {
    const result = evaluateAuditReport({
      report: reportWithBraceExpansion("critical"),
      allowances: [],
      today: "2026-07-26",
    });

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].severity).toBe("critical");
  });

  it("reports the root advisory once rather than every package it flows through", () => {
    const report = reportWithBraceExpansion();
    report.vulnerabilities["brace-expansion"].effects = ["minimatch"];
    report.vulnerabilities.minimatch = {
      name: "minimatch",
      severity: "high",
      isDirect: false,
      via: ["brace-expansion"],
      effects: [],
      range: "*",
      nodes: ["node_modules/aws-cdk-lib/node_modules/minimatch"],
      fixAvailable: true,
    };

    const result = evaluateAuditReport({ report, allowances: [], today: "2026-07-26" });

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].package).toBe("brace-expansion");
  });

  it("rejects an allowance that is missing a required field", () => {
    const incomplete = braceExpansionAllowance();
    delete incomplete.expires;

    expect(() =>
      evaluateAuditReport({
        report: reportWithBraceExpansion(),
        allowances: [incomplete],
        today: "2026-07-26",
      }),
    ).toThrow(/expires/);
  });

  it("rejects an allowance whose expiry is not an ISO calendar date", () => {
    expect(() =>
      evaluateAuditReport({
        report: reportWithBraceExpansion(),
        allowances: [braceExpansionAllowance({ expires: "31/10/2026" })],
        today: "2026-07-26",
      }),
    ).toThrow(/YYYY-MM-DD/);
  });
});

describe("the one-month ceiling on an exception", () => {
  function evaluateWithExpiry(expires, today) {
    return () =>
      evaluateAuditReport({
        report: reportWithBraceExpansion(),
        allowances: [braceExpansionAllowance({ expires })],
        today,
      });
  }

  it("accepts an expiry exactly one month after today", () => {
    expect(evaluateWithExpiry("2026-12-05", "2026-11-05")()).toEqual({
      failures: [],
      expired: [],
      unused: [],
    });
  });

  it("refuses an expiry one day past one month after today, naming the entry and the rule", () => {
    expect(evaluateWithExpiry("2026-12-05", "2026-11-05")).not.toThrow();

    expect(evaluateWithExpiry("2026-12-06", "2026-11-05")).toThrow(
      'Allowance 0 ("brace-expansion") expires on 2026-12-06, more than one month after today (2026-11-05): ' +
        "an exception runs at most one month from the day it is written or renewed, so it may expire on 2026-12-05 at the latest.",
    );
  });

  it("takes one month after the 31st as the last day of the next month", () => {
    expect(evaluateWithExpiry("2027-02-28", "2027-01-31")).not.toThrow();

    expect(evaluateWithExpiry("2027-03-01", "2027-01-31")).toThrow(
      /expires on 2027-03-01, more than one month after today \(2027-01-31\).*2027-02-28 at the latest/,
    );
  });
});

/**
 * What `npm audit --json` printed, with no network, from `node:26-alpine`
 * (npm 11.21.3) on 5 December 2026: an answer, but not an audit report.
 */
const unreachableAdvisoryServiceAnswer = {
  message:
    "request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed, " +
    "reason: getaddrinfo EAI_AGAIN registry.npmjs.org",
  error: { summary: "", detail: "" },
};

function secondAllowance() {
  return {
    advisory: "https://github.com/advisories/GHSA-qxr8-q827-836c",
    package: "glob",
    nodes: ["node_modules/glob"],
    expires: "2026-12-31",
    reason: "Reached only through test tooling.",
  };
}

function expectNothingAuditedWithoutOutage(answer) {
  const evaluate = () =>
    evaluateAuditReport({
      report: answer,
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

  expect(evaluate).toThrow(/nothing was audited/);
  expect(evaluate).not.toThrow(/could not be reached|brace-expansion/);
}

describe("an answer that is not a complete audit report", () => {
  it("does not pass when npm could not reach the advisory service and no exception is recorded", () => {
    expect(() =>
      evaluateAuditReport({
        report: unreachableAdvisoryServiceAnswer,
        allowances: [],
        today: "2026-12-05",
      }),
    ).toThrow(/nothing was audited/);
  });

  it("names no recorded exception when npm could not reach the advisory service", () => {
    const evaluate = () =>
      evaluateAuditReport({
        report: unreachableAdvisoryServiceAnswer,
        allowances: [braceExpansionAllowance(), secondAllowance()],
        today: "2026-12-05",
      });

    expect(evaluate).toThrow(/nothing was audited/);
    expect(evaluate).not.toThrow(/brace-expansion|glob|GHSA-|allow|exception/i);
  });

  it("says in plain words that the advisory service could not be reached, and shows what npm said", () => {
    expect(() =>
      evaluateAuditReport({
        report: unreachableAdvisoryServiceAnswer,
        allowances: [],
        today: "2026-12-05",
      }),
    ).toThrow(
      /advisory service could not be reached[\s\S]*getaddrinfo EAI_AGAIN registry\.npmjs\.org/,
    );
  });

  it.each([
    [
      "a registry that never answers",
      "network timeout at: https://registry.npmjs.org/-/npm/v1/security/advisories/bulk",
    ],
    [
      "a registry that drops the connection",
      "request to https://registry.npmjs.org/-/npm/v1/security/advisories/bulk failed, reason: socket hang up",
    ],
  ])(
    "says in plain words that the advisory service could not be reached for %s",
    (_case, message) => {
      expect(() =>
        evaluateAuditReport({
          report: { message, error: { summary: "", detail: "" } },
          allowances: [],
          today: "2026-12-05",
        }),
      ).toThrow(/advisory service could not be reached/);
    },
  );

  it("fails as nothing audited, not as an outage, for an object with no auditReportVersion", () => {
    expectNothingAuditedWithoutOutage({ vulnerabilities: {} });
  });

  it("fails as nothing audited, not as an outage, for an object with no vulnerabilities", () => {
    expectNothingAuditedWithoutOutage({ auditReportVersion: 2 });
  });

  it("fails as nothing audited, not as an outage, for a version that is not a number", () => {
    expectNothingAuditedWithoutOutage({ auditReportVersion: "2", vulnerabilities: {} });
  });

  it("fails as nothing audited, not as an outage, for vulnerabilities that are not an object", () => {
    expectNothingAuditedWithoutOutage({ auditReportVersion: 2, vulnerabilities: [] });
  });

  it("fails as nothing audited, not as an outage, for vulnerabilities that are null", () => {
    expectNothingAuditedWithoutOutage({ auditReportVersion: 2, vulnerabilities: null });
  });

  it("fails as nothing audited, not as an outage, for an array", () => {
    expectNothingAuditedWithoutOutage([{ auditReportVersion: 2, vulnerabilities: {} }]);
  });

  it("fails as nothing audited, not as an outage, for null", () => {
    expectNothingAuditedWithoutOutage(null);
  });

  it("fails as nothing audited, not as an outage, for a number", () => {
    expectNothingAuditedWithoutOutage(0);
  });

  it("fails as nothing audited, not as an outage, for a string", () => {
    expectNothingAuditedWithoutOutage("ok");
  });

  it("accepts a complete report whatever its numeric version", () => {
    const result = evaluateAuditReport({
      report: { ...reportWithBraceExpansion(), auditReportVersion: 3 },
      allowances: [braceExpansionAllowance()],
      today: "2026-07-26",
    });

    expect(result).toEqual({ failures: [], expired: [], unused: [] });
  });
});

describe("the recorded allowlist", () => {
  const recorded = JSON.parse(
    readFileSync(
      path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "../../../config/audit-allowlist.json",
      ),
      "utf8",
    ),
  );

  // The gate's own run reports an expired or unused entry; this pins only that
  // every recorded entry is well formed on the day the suite runs, as the gate
  // judges it on the day it runs, so adding, renewing or removing an exception
  // needs no edit here.
  const today = new Date().toISOString().slice(0, 10);

  it.each(Object.keys(recorded))("is well formed for the %s scope", (scope) => {
    expect(() =>
      evaluateAuditReport({
        report: { auditReportVersion: 2, vulnerabilities: {} },
        allowances: recorded[scope],
        today,
      }),
    ).not.toThrow();
  });
});
