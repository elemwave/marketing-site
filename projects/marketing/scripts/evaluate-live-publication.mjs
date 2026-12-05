const MARKETING_HEADLINE = "Know what your platform emits, withstands and reflects.";
const PARTNERSHIPS_HEADING = "Partnerships Built On Technical Trust";
const NOT_FOUND_HEADING = "Page not found";
const SEARCH_EXCLUSION = "noindex, nofollow";
const SECURITY_HEADERS = [
  {
    name: "strict-transport-security",
    declared: "strictTransportSecurity",
    normalise: directiveList,
  },
  { name: "x-content-type-options", declared: "contentTypeOptions", normalise: token },
  { name: "x-frame-options", declared: "frameOptions", normalise: token },
  { name: "referrer-policy", declared: "referrerPolicy", normalise: token },
];
const ASSET_KINDS = {
  script: { label: "script", mediaTypes: ["text/javascript", "application/javascript"] },
  style: { label: "style sheet", mediaTypes: ["text/css"] },
};

export function evaluateLivePublication(input, collected) {
  const results = [
    evaluateRevision(input.intendedRevision, collected.revision),
    evaluateHomePage(collected.homePage),
    evaluateContentPolicy(collected.homePage),
    evaluateInsecureRedirect(input.origin, collected.insecure),
    evaluateNestedPath(collected.nestedPath),
    evaluateNotFound(collected.notFound),
  ];

  if (input.environmentKind === "pre-production") {
    results.push(evaluateUnauthorised(collected.unauthorised));
    results.push(evaluateSearchExclusion(collected.searchExclusion, { required: true }));
  } else {
    results.push(evaluateSearchExclusion(collected.searchExclusion, { required: false }));
  }

  results.push(
    ...evaluateSecurityHeaders(input.declaredHeaders, collected.headerResponses),
    ...evaluateHomePageAssets(collected.homePage),
    evaluateHomePageScripts(collected.homePage),
  );

  return results;
}

function evaluateRevision(intended, observed = {}) {
  const live = observed.revision;
  if (live === intended && live) {
    return pass("revision");
  }
  return fail(
    "revision",
    `expected ${intended}, live copy serves ${live === undefined || live === "" ? "nothing" : live}`,
  );
}

function evaluateHomePage(observed = {}) {
  const heading = (observed.heading ?? "").trim();
  if (heading === MARKETING_HEADLINE) {
    return pass("home-page");
  }
  if (!heading) {
    return fail("home-page", "missing heading");
  }
  return fail("home-page", `heading was ${JSON.stringify(heading)}, not the marketing headline`);
}

function evaluateContentPolicy(observed = {}) {
  const headers = observed.headers ?? {};
  const enforcing = header(headers, "content-security-policy");
  const reportOnly = header(headers, "content-security-policy-report-only");
  const refusals = observed.refusals ?? [];

  if (reportOnly) {
    return fail("content-policy", "report-only content policy is present");
  }
  if (!enforcing) {
    return fail("content-policy", "missing enforcing content policy");
  }
  if (refusals.length > 0) {
    return fail("content-policy", refusals[0]);
  }
  return pass("content-policy");
}

function evaluateInsecureRedirect(origin, observed = {}) {
  const status = observed.status;
  const location = header(observed.headers ?? {}, "location");
  if (isRedirect(status) && isEquivalentHttpsLocation(origin, location)) {
    return pass("insecure-redirect");
  }
  const destination = location ? ` to ${location}` : "";
  return fail("insecure-redirect", `insecure request returned ${status}${destination}`);
}

function evaluateNestedPath(observed = {}) {
  const body = observed.body ?? "";
  if (observed.status === 200 && body.includes(PARTNERSHIPS_HEADING)) {
    return pass("nested-path");
  }
  return fail(
    "nested-path",
    `nested path returned ${observed.status} without ${JSON.stringify(PARTNERSHIPS_HEADING)}`,
  );
}

function evaluateNotFound(observed = {}) {
  const body = observed.body ?? "";
  if (observed.status === 404 && body.includes(NOT_FOUND_HEADING)) {
    return pass("not-found");
  }
  return fail(
    "not-found",
    `unknown path returned ${observed.status} ${body.includes(NOT_FOUND_HEADING) ? "with the not-found page" : "without the not-found page"}`,
  );
}

function evaluateUnauthorised(observed = {}) {
  const authenticate = header(observed.headers ?? {}, "www-authenticate") ?? "";
  if (observed.status === 401 && authenticate.startsWith("Basic")) {
    return pass("unauthorised");
  }
  return fail("unauthorised", `credential-gate probe returned ${observed.status}`);
}

function evaluateSearchExclusion(observed = {}, { required }) {
  const robots = (header(observed.headers ?? {}, "x-robots-tag") ?? "").trim().toLowerCase();
  const present = robots === SEARCH_EXCLUSION;
  if (required) {
    return present
      ? pass("search-exclusion")
      : fail("search-exclusion", "missing noindex, nofollow instruction");
  }
  return present
    ? fail("search-exclusion", "public site carries noindex, nofollow")
    : pass("search-exclusion");
}

function evaluateSecurityHeaders(declared, responses) {
  return responses.flatMap((response) =>
    SECURITY_HEADERS.map((rule) => evaluateSecurityHeader(declared[rule.declared], response, rule)),
  );
}

function evaluateSecurityHeader(expected, { path, headers }, { name, normalise }) {
  const received = header(headers, name);
  if (received === undefined) {
    return fail("security-header", `${path} ${name} missing`);
  }
  if (normalise(received) === normalise(expected)) {
    return pass("security-header");
  }
  return fail(
    "security-header",
    `${path} ${name} was ${JSON.stringify(received)}, expected ${JSON.stringify(expected)}`,
  );
}

function token(value) {
  return String(value).trim().toLowerCase();
}

function directiveList(value) {
  return String(value).split(";").map(token).filter(Boolean).sort().join(";");
}

function evaluateHomePageAssets({ assets, failedAssets }) {
  const failures = [
    ...kindsNotRequested([...assets, ...failedAssets]),
    ...assets.filter((asset) => !isServedAsset(asset)).map(describeAnswer),
    ...failedAssets.map((asset) => fail("home-page-assets", `${asset.url} got no answer`)),
  ];
  return failures.length > 0 ? failures : [pass("home-page-assets")];
}

function kindsNotRequested(requested) {
  return Object.entries(ASSET_KINDS)
    .filter(([kind]) => !requested.some((asset) => asset.kind === kind))
    .map(([, { label }]) => fail("home-page-assets", `the home page loaded no ${label}`));
}

function isServedAsset({ kind, status, contentType }) {
  const mediaType = String(contentType ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  return status === 200 && ASSET_KINDS[kind].mediaTypes.includes(mediaType);
}

function describeAnswer({ url, status, contentType }) {
  const type = contentType ? `type ${JSON.stringify(contentType)}` : "no type";
  return fail("home-page-assets", `${url} answered ${status} with ${type}`);
}

function evaluateHomePageScripts({ pageErrors: count }) {
  if (count === 0) {
    return pass("home-page-scripts");
  }
  return fail(
    "home-page-scripts",
    `the home page (/) raised ${count} script error${count === 1 ? "" : "s"}`,
  );
}

function header(headers, name) {
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return value;
    }
  }
  return undefined;
}

function isRedirect(status) {
  return status >= 300 && status < 400;
}

function isEquivalentHttpsLocation(origin, location) {
  if (!location) {
    return false;
  }
  try {
    const intended = new URL(origin);
    const actual = new URL(location, origin);
    return actual.protocol === "https:" && actual.host === intended.host;
  } catch {
    return false;
  }
}

function pass(name) {
  return { name, passed: true };
}

function fail(name, reason) {
  return { name, passed: false, reason };
}
