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
    evaluateHomePage(collected.homePage, collected.published?.home),
    evaluateContentPolicy(collected.homePage),
    evaluateInsecureRedirect(input.origin, collected.insecure),
    evaluatePublishedDocument("nested-path", "nested path", 200, {
      observed: collected.nestedPath,
      published: collected.published?.nestedPath,
      file: "partnerships.html",
    }),
    evaluatePublishedDocument("not-found", "unknown path", 404, {
      observed: collected.notFound,
      published: collected.published?.notFound,
      file: "404.html",
    }),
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

// The live home heading is compared with the heading of the index.html just
// published, so the check holds none of the site's wording.
function evaluateHomePage(observed = {}, published = {}) {
  if (published.document === undefined) {
    return fail("home-page", "published files hold no index.html");
  }
  const expected = (published.heading ?? "").trim();
  if (!expected) {
    return fail("home-page", "published index.html has no main heading");
  }
  const heading = (observed.heading ?? "").trim();
  if (!heading) {
    return fail("home-page", "missing heading");
  }
  if (heading === expected) {
    return pass("home-page");
  }
  return fail(
    "home-page",
    `heading was ${JSON.stringify(heading)}, published index.html has ${JSON.stringify(expected)}`,
  );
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

// A fetched page passes on its expected status and a body equal to the
// document just published under `file`; no heading is read from either side.
function evaluatePublishedDocument(
  name,
  subject,
  expectedStatus,
  { observed = {}, published = {}, file },
) {
  const document = published.document;
  if (document === undefined) {
    return fail(name, `published files hold no ${file}`);
  }
  if (document === "") {
    return fail(name, `published ${file} is empty`);
  }
  if (observed.status !== expectedStatus) {
    return fail(name, `${subject} returned ${observed.status}, expected ${expectedStatus}`);
  }
  if (observed.body === document) {
    return pass(name);
  }
  return fail(
    name,
    `${subject} returned ${expectedStatus} with a body that differs from published ${file}`,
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
