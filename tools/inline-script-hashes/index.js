const { createHash } = require("node:crypto");
const { readFileSync, readdirSync } = require("node:fs");
const { join, extname } = require("node:path");

const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;

function listHtmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listHtmlFiles(path);
    return extname(path) === ".html" ? [path] : [];
  });
}

function hashesForHtml(html) {
  return [...html.matchAll(INLINE_SCRIPT)].map(
    (match) => `sha256-${createHash("sha256").update(match[1], "utf8").digest("base64")}`,
  );
}

function collectHashes(exportDirectory) {
  const hashes = new Set();
  for (const file of listHtmlFiles(exportDirectory)) {
    for (const hash of hashesForHtml(readFileSync(file, "utf8"))) hashes.add(hash);
  }
  return [...hashes].sort();
}

function applyHashes(policy, hashes) {
  const quoted = hashes.map((hash) => `'${hash}'`).join(" ");
  return policy.replace("script-src 'self'", `script-src 'self' ${quoted}`);
}

// `serve`, which serves the export to the browser tests, refuses a header value
// longer than this (the header `value` schema of `@zeit/schemas`, which it validates
// `serve.json` against).
const TEST_SERVER_LIMIT = 2048;

// CloudFront's default quota for the Content-Security-Policy value of a response
// headers policy (AWS Service Quotas, read on 5 Dec 2026). The quota can be raised
// on request; once it is, this figure is the one to change to match.
const DEPLOYED_RESPONSE_HEADERS_LIMIT = 1783;

/** The Content-Security-Policy value the deployment sends: the policy with the hashes, then the transport directives. */
function deployedContentSecurityPolicy(declaration, hashes) {
  return `${applyHashes(declaration.documentContentSecurityPolicy, hashes)}; ${declaration.secureTransportDirectives}`;
}

const LENGTH_LIMITS = [
  {
    measures: "testServerPolicy",
    limit: TEST_SERVER_LIMIT,
    describe: (limit) =>
      `serve, which serves the export to the browser tests, accepts a header value of at most ${limit} characters`,
  },
  {
    measures: "deployedValue",
    limit: DEPLOYED_RESPONSE_HEADERS_LIMIT,
    describe: (limit) =>
      `CloudFront accepts a Content-Security-Policy value of at most ${limit} characters in a response headers policy; ` +
      "the quota can be raised on request in AWS Service Quotas",
  },
];

/**
 * Why the content policy is too long for a consumer, or undefined when every value given
 * is within its limit. A value exactly at its limit is accepted.
 */
function contentPolicyLengthFailure(values, hashCount) {
  const overshoots = LENGTH_LIMITS.filter(
    ({ measures, limit }) => (values[measures] ?? "").length > limit,
  ).map(({ measures, limit, describe }) => {
    const length = values[measures].length;
    return `- ${describe(limit)}: this one is ${length} characters, ${length - limit} over.`;
  });

  if (overshoots.length === 0) return undefined;

  return [
    `The content security policy is too long for what receives it (${hashCount} inline-script hashes):`,
    ...overshoots,
  ].join("\n");
}

module.exports = {
  listHtmlFiles,
  hashesForHtml,
  collectHashes,
  applyHashes,
  TEST_SERVER_LIMIT,
  DEPLOYED_RESPONSE_HEADERS_LIMIT,
  deployedContentSecurityPolicy,
  contentPolicyLengthFailure,
};
