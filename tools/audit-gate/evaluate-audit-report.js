/**
 * Decides whether an `npm audit --json` report clears the vulnerability gate,
 * given the exceptions recorded in `config/audit-allowlist.json`.
 *
 * Pure: no filesystem, no process, no clock. The caller supplies the report,
 * the allowances for its ecosystem, and today's date.
 */

const BLOCKING_SEVERITIES = new Set(["high", "critical"]);
const ISO_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;
const REQUIRED_ALLOWANCE_FIELDS = ["advisory", "package", "nodes", "expires", "reason"];

/**
 * What npm's answer says when the advisory service could not be reached: a
 * network failure code, npm's own wording for a request that timed out or a
 * connection that was dropped, or an HTTP status the service answers while it
 * is down or overloaded.
 */
const UNREACHABLE_ADVISORY_SERVICE = new RegExp(
  [
    String.raw`\bE(?:429|500|502|503|504)\b`,
    String.raw`\b(?:EAI_AGAIN|ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|UND_ERR_CONNECT_TIMEOUT|ERR_SOCKET_TIMEOUT)\b`,
    String.raw`\b(?:429|500|502|503|504)\s+(?:Too Many Requests|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout)\b`,
    String.raw`temporary failure in name resolution|network is unreachable|connection (?:reset|timed out)`,
    String.raw`network timeout at:|socket hang up`,
  ].join("|"),
  "i",
);

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Only a complete report has been audited: one JSON object with a numeric
 * `auditReportVersion` and an object `vulnerabilities`. npm also answers with
 * JSON that is not one — when the advisory service cannot be reached, an
 * object holding only `message` and `error` — and reading that as a report
 * without findings would pass the gate, or call every recorded exception
 * unused, with nothing audited. The rule is the shape, not the version.
 *
 * The error names nothing from the allowlist: with no report, nothing is
 * known about whether an exception still applies.
 */
function assertCompleteAuditReport(report) {
  if (
    isObject(report) &&
    typeof report.auditReportVersion === "number" &&
    isObject(report.vulnerabilities)
  ) {
    return;
  }

  throw new Error(describeMissingAuditReport(JSON.stringify(report, null, 2)));
}

/**
 * Why the gate could not run when npm gave no audit report, whatever it gave
 * instead: nothing, text, or JSON that is not a report. `npmSaid` is npm's own
 * output, shown as it is and read for nothing but an outage.
 */
export function describeMissingAuditReport(npmSaid) {
  const outage = UNREACHABLE_ADVISORY_SERVICE.test(npmSaid)
    ? " The advisory service could not be reached, so this is an outage, not a clean audit; run the gate again once it can be reached."
    : "";

  return `npm audit did not return an audit report, so nothing was audited.${outage}\nnpm said:\n${npmSaid}`;
}

/**
 * A malformed allowlist is a configuration mistake, not a vulnerability, so it
 * throws rather than being folded into the gate's findings.
 */
function assertWellFormedAllowance(allowance, index, today) {
  for (const field of REQUIRED_ALLOWANCE_FIELDS) {
    if (allowance[field] === undefined) {
      throw new Error(`Allowance ${index} is missing the required field "${field}".`);
    }
  }

  if (!Array.isArray(allowance.nodes) || allowance.nodes.length === 0) {
    throw new Error(
      `Allowance ${index} ("${allowance.package}") must list at least one node path.`,
    );
  }

  if (!ISO_CALENDAR_DATE.test(allowance.expires)) {
    throw new Error(
      `Allowance ${index} ("${allowance.package}") has expiry "${allowance.expires}"; ` +
        "expected an ISO calendar date in YYYY-MM-DD form.",
    );
  }

  assertWithinOneMonth(allowance, index, today);
}

/**
 * An exception runs at most one month from the day it is written or renewed,
 * so an expiry later than one month after the day the gate runs cannot have
 * been written within that ceiling. One month after a date is the same day of
 * the next month, or that month's last day where it has no such day, as
 * `Temporal.PlainDate` adds a month.
 */
function assertWithinOneMonth(allowance, index, today) {
  const latest = Temporal.PlainDate.from(today).add({ months: 1 }).toString();

  if (allowance.expires > latest) {
    throw new Error(
      `Allowance ${index} ("${allowance.package}") expires on ${allowance.expires}, ` +
        `more than one month after today (${today}): an exception runs at most one month ` +
        `from the day it is written or renewed, so it may expire on ${latest} at the latest.`,
    );
  }
}

/**
 * Flattens the report into one finding per advisory, so exceptions remain
 * reviewable even when the advisory is below the blocking threshold.
 *
 * A vulnerability whose `via` entries are all package names is a downstream
 * effect of another entry that is reported in its own right, so listing it
 * again would report a single root cause several times over.
 */
function collectFindings(report) {
  const findings = [];

  for (const vulnerability of Object.values(report.vulnerabilities)) {
    for (const via of vulnerability.via ?? []) {
      if (typeof via === "string") {
        continue;
      }

      findings.push({
        package: vulnerability.name,
        advisory: via.url,
        title: via.title,
        severity: via.severity,
        range: via.range,
        nodes: vulnerability.nodes ?? [],
      });
    }
  }

  return findings;
}

function describesSameAdvisory(allowance, finding) {
  return allowance.advisory === finding.advisory && allowance.package === finding.package;
}

/**
 * Every path the advisory was found at must be listed. A vulnerable package
 * reaching the tree through a new parent is a new exposure, and inherits an
 * exception nobody reviewed if path coverage is not checked.
 */
function coversEveryPath(allowance, finding) {
  return finding.nodes.every((node) => allowance.nodes.includes(node));
}

export function evaluateAuditReport({ report, allowances, today }) {
  assertCompleteAuditReport(report);
  allowances.forEach((allowance, index) => assertWellFormedAllowance(allowance, index, today));

  const findings = collectFindings(report);
  const failures = [];
  const expired = [];

  for (const finding of findings) {
    const allowance = allowances.find((candidate) => describesSameAdvisory(candidate, finding));

    if (allowance && today > allowance.expires) {
      expired.push({ ...finding, expires: allowance.expires, reason: allowance.reason });
      continue;
    }

    if (!allowance || !coversEveryPath(allowance, finding)) {
      if (BLOCKING_SEVERITIES.has(finding.severity)) {
        failures.push(finding);
      }
    }
  }

  const unused = allowances.filter(
    (allowance) => !findings.some((finding) => describesSameAdvisory(allowance, finding)),
  );

  return { failures, expired, unused };
}
