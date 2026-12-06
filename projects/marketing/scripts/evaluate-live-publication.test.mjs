import { expect, test } from "vitest";
import { evaluateLivePublication } from "./evaluate-live-publication.mjs";

const MARKETING_HEADLINE = "Know what your platform emits, withstands and reflects.";
const PREVIOUS_HEADLINE = "What does your platform emit, withstand and reflect?";
const FORMER_HEADLINE = "INNOVATIVE SOLUTIONS FOR ADVANCED ELECTROMAGNETICS SIMULATIONS";
const INTENDED_REVISION = "bed2859abc123";
const PUBLIC_ORIGIN = "https://www.elemwave.com";
const PRE_PRODUCTION_ORIGIN = "https://staging.elemwave.com";

const DECLARED_HEADERS = {
  contentTypeOptions: "nosniff",
  strictTransportSecurity: "max-age=31536000; includeSubDomains",
  frameOptions: "DENY",
  referrerPolicy: "strict-origin-when-cross-origin",
};
const SECURITY_HEADERS = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
};
const PARTNERSHIPS_DOCUMENT = "<h1>Partnerships Built On Technical Trust</h1>";
const NOT_FOUND_DOCUMENT = "<h1>Page not found</h1>";
const HEADER_PATHS = ["/", "/version.json", "/partnerships", "/this-path-has-no-page"];
const SCRIPT_URL = `${PUBLIC_ORIGIN}/_next/static/chunks/main-0a1b2c.js`;
const STYLE_URL = `${PUBLIC_ORIGIN}/_next/static/css/app-3d4e5f.css`;

function script(overrides = {}) {
  return {
    url: SCRIPT_URL,
    kind: "script",
    status: 200,
    contentType: "application/javascript",
    ...overrides,
  };
}

function style(overrides = {}) {
  return { url: STYLE_URL, kind: "style", status: 200, contentType: "text/css", ...overrides };
}

function passingHomePage(overrides = {}) {
  return {
    heading: MARKETING_HEADLINE,
    headers: {
      "content-security-policy": "default-src 'self'; script-src 'self'",
      ...SECURITY_HEADERS,
    },
    refusals: [],
    assets: [script(), style()],
    failedAssets: [],
    pageErrors: 0,
    ...overrides,
  };
}

function passingHeaderResponses() {
  return HEADER_PATHS.map((path) => ({ path, headers: { ...SECURITY_HEADERS } }));
}

function passingPublished() {
  return {
    home: {
      file: "index.html",
      document: `<main><h1>${MARKETING_HEADLINE}</h1></main>`,
      heading: MARKETING_HEADLINE,
    },
    nestedPath: { file: "partnerships.html", document: PARTNERSHIPS_DOCUMENT },
    notFound: { file: "404.html", document: NOT_FOUND_DOCUMENT },
  };
}

function passingPublicCollected(overrides = {}) {
  return {
    revision: { revision: INTENDED_REVISION },
    homePage: passingHomePage(),
    insecure: {
      status: 301,
      headers: { location: `${PUBLIC_ORIGIN}/` },
    },
    nestedPath: {
      status: 200,
      body: PARTNERSHIPS_DOCUMENT,
    },
    notFound: {
      status: 404,
      body: NOT_FOUND_DOCUMENT,
    },
    searchExclusion: { headers: {} },
    headerResponses: passingHeaderResponses(),
    published: passingPublished(),
    ...overrides,
  };
}

function passingPreProductionCollected(overrides = {}) {
  return {
    ...passingPublicCollected({
      insecure: {
        status: 301,
        headers: { location: `${PRE_PRODUCTION_ORIGIN}/` },
      },
      searchExclusion: { headers: { "x-robots-tag": "noindex, nofollow" } },
    }),
    unauthorised: {
      status: 401,
      headers: { "www-authenticate": 'Basic realm="Elemwave staging"' },
    },
    ...overrides,
  };
}

function observation(results, name) {
  return results.find((result) => result.name === name);
}

const PUBLIC_INPUT = {
  origin: PUBLIC_ORIGIN,
  intendedRevision: INTENDED_REVISION,
  environmentKind: "public",
  declaredHeaders: DECLARED_HEADERS,
};
const PRE_PRODUCTION_INPUT = {
  origin: PRE_PRODUCTION_ORIGIN,
  intendedRevision: INTENDED_REVISION,
  environmentKind: "pre-production",
  declaredHeaders: DECLARED_HEADERS,
};

test.each([
  { label: "a matching revision passes", revision: { revision: INTENDED_REVISION }, passed: true },
  {
    label: "a different SHA fails",
    revision: { revision: "ffffffffffff" },
    passed: false,
    reasonMatch: /ffffffffffff/,
  },
  { label: "an empty revision fails", revision: { revision: "" }, passed: false },
  { label: "a missing revision fails", revision: {}, passed: false },
])("$label", ({ revision, passed, reasonMatch }) => {
  const results = evaluateLivePublication(PUBLIC_INPUT, passingPublicCollected({ revision }));
  expect(observation(results, "revision").passed).toBe(passed);
  if (reasonMatch) {
    expect(observation(results, "revision").reason).toMatch(reasonMatch);
  }
});

test("the marketing home-page heading with no content-policy refusals passes", () => {
  const results = evaluateLivePublication(PUBLIC_INPUT, passingPublicCollected());
  expect(observation(results, "home-page").passed).toBe(true);
  expect(observation(results, "content-policy").passed).toBe(true);
});

test.each([
  {
    label: "a missing heading fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({ homePage: passingHomePage({ heading: "" }) }),
    name: "home-page",
    passed: false,
    reasonMatch: /missing heading/,
  },
  {
    label: "the former headline fails, naming it and the heading the published home page holds",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({ homePage: passingHomePage({ heading: FORMER_HEADLINE }) }),
    name: "home-page",
    passed: false,
    reasonMatch: new RegExp(
      `heading was "${escaped(FORMER_HEADLINE)}", published index.html has "${escaped(MARKETING_HEADLINE)}"`,
    ),
  },
  {
    label: "a heading that merely contains the headline fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: `${MARKETING_HEADLINE} Elemwave answers it` }),
    }),
    name: "home-page",
    passed: false,
    reasonMatch: /Elemwave answers it/,
  },
  {
    label: "a reworded headline fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({
        heading: "Know what your platform emits, resists and reflects.",
      }),
    }),
    name: "home-page",
    passed: false,
  },
  {
    label: "the previous question heading fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: PREVIOUS_HEADLINE }),
    }),
    name: "home-page",
    passed: false,
    reasonMatch: /What does your platform emit/,
  },
  {
    label: "a heading with markup around the headline fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: `<span>${MARKETING_HEADLINE}</span>` }),
    }),
    name: "home-page",
    passed: false,
    reasonMatch: /<span>/,
  },
  {
    label: "a page whose heading is an error page's fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: "Application error" }),
    }),
    name: "home-page",
    passed: false,
    reasonMatch: /Application error/,
  },
  {
    label: "a heading with surrounding whitespace passes",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: `\n  ${MARKETING_HEADLINE}  \n` }),
    }),
    name: "home-page",
    passed: true,
  },
  {
    label: "a heading of Page not found fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({ homePage: passingHomePage({ heading: "Page not found" }) }),
    name: "home-page",
    passed: false,
    reasonMatch: /Page not found/,
  },
  {
    label:
      "a live home heading that agrees with the published home heading passes, whatever the words are",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({ heading: "Signals, measured end to end" }),
      published: {
        ...passingPublished(),
        home: {
          file: "index.html",
          document: "<h1>Signals, measured end to end</h1>",
          heading: "Signals, measured end to end",
        },
      },
    }),
    name: "home-page",
    passed: true,
  },
  {
    label: "a report-only content policy fails even when an enforcing policy is also present",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({
        headers: {
          "content-security-policy": "default-src 'self'",
          "content-security-policy-report-only": "default-src 'none'",
        },
      }),
    }),
    name: "content-policy",
    passed: false,
    reasonMatch: /report-only/i,
  },
  {
    label: "a missing enforcing content policy fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({ homePage: passingHomePage({ headers: {} }) }),
    name: "content-policy",
    passed: false,
  },
  {
    label: "a content-policy refusal message fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      homePage: passingHomePage({
        refusals: [
          "Refused to execute inline script because it violates the following Content Security Policy directive",
        ],
      }),
    }),
    name: "content-policy",
    passed: false,
    reasonMatch: /Refused to execute/,
  },
  {
    label: "an insecure request with a 3xx Location to the equivalent https origin passes",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected(),
    name: "insecure-redirect",
    passed: true,
  },
  {
    label: "a 200 on the insecure address fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      insecure: { status: 200, headers: { location: `${PUBLIC_ORIGIN}/` } },
    }),
    name: "insecure-redirect",
    passed: false,
    reasonMatch: /200/,
  },
  {
    label: "nested /partnerships 200 whose body equals the published partnerships.html passes",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected(),
    name: "nested-path",
    passed: true,
  },
  {
    label: "nested /partnerships with a different body fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      nestedPath: { status: 200, body: "<h1>Something else</h1>" },
    }),
    name: "nested-path",
    passed: false,
    reasonMatch: /differs/,
  },
  {
    label: "an unknown path with status 404 and the not-found page passes",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected(),
    name: "not-found",
    passed: true,
  },
  {
    label: "an unknown path with status 200 and the not-found body fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      notFound: { status: 200, body: "<h1>Page not found</h1>" },
    }),
    name: "not-found",
    passed: false,
    reasonMatch: /200/,
  },
  {
    label: "an unknown path with status 404 and a different body fails",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      notFound: { status: 404, body: "<h1>Missing</h1>" },
    }),
    name: "not-found",
    passed: false,
    reasonMatch: /differs/,
  },
  {
    label:
      "a pre-production request without credentials returning 401 and Basic WWW-Authenticate passes",
    input: PRE_PRODUCTION_INPUT,
    collected: passingPreProductionCollected(),
    name: "unauthorised",
    passed: true,
  },
  {
    label: "a 403 for the credential-gate probe fails",
    input: PRE_PRODUCTION_INPUT,
    collected: passingPreProductionCollected({
      unauthorised: {
        status: 403,
        headers: { "www-authenticate": 'Basic realm="Elemwave staging"' },
      },
    }),
    name: "unauthorised",
    passed: false,
    reasonMatch: /403/,
  },
  {
    label: "successful pre-production home-page headers with x-robots-tag noindex, nofollow pass",
    input: PRE_PRODUCTION_INPUT,
    collected: passingPreProductionCollected(),
    name: "search-exclusion",
    passed: true,
  },
  {
    label:
      "successful pre-production home-page headers without the search-exclusion instruction fail",
    input: PRE_PRODUCTION_INPUT,
    collected: passingPreProductionCollected({ searchExclusion: { headers: {} } }),
    name: "search-exclusion",
    passed: false,
  },
  {
    label: "successful public-site home-page headers with the search-exclusion instruction fail",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected({
      searchExclusion: { headers: { "x-robots-tag": "noindex, nofollow" } },
    }),
    name: "search-exclusion",
    passed: false,
  },
  {
    label: "successful public-site home-page headers without the search-exclusion instruction pass",
    input: PUBLIC_INPUT,
    collected: passingPublicCollected(),
    name: "search-exclusion",
    passed: true,
  },
])("$label", ({ input, collected, name, passed, reasonMatch }) => {
  const results = evaluateLivePublication(input, collected);
  expect(observation(results, name).passed).toBe(passed);
  if (reasonMatch) {
    expect(observation(results, name).reason).toMatch(reasonMatch);
  }
});

// Each observation judged against the export just published: a published file
// that is missing or empty fails naming it, even when the live side is empty
// too, and a fetched page with the wrong status fails naming the status even
// when its body equals the published document.
const PUBLISHED_OBSERVATIONS = [
  { name: "home-page", key: "home", file: "index.html" },
  { name: "nested-path", key: "nestedPath", file: "partnerships.html", status: 200 },
  { name: "not-found", key: "notFound", file: "404.html", status: 404 },
];

function withPublished(key, entry, overrides = {}) {
  const published = passingPublished();
  return passingPublicCollected({
    published: { ...published, [key]: { ...published[key], ...entry } },
    ...overrides,
  });
}

test.each(
  PUBLISHED_OBSERVATIONS.flatMap(({ name, key, file, status }) => {
    const subject = key === "home" ? "" : key === "nestedPath" ? "nested path" : "unknown path";
    const emptyLive =
      key === "home"
        ? { homePage: passingHomePage({ heading: "" }) }
        : { [key]: { status, body: "" } };
    const cases = [
      {
        label: `${name}: published file missing fails naming the file`,
        name,
        collected: withPublished(key, {
          document: undefined,
          ...(key === "home" && { heading: "" }),
        }),
        reasonMatch: new RegExp(`published files hold no ${escaped(file)}`),
      },
      {
        label: `${name}: published file empty fails naming it`,
        name,
        collected: withPublished(
          key,
          key === "home" ? { document: "<main></main>", heading: "" } : { document: "" },
          emptyLive,
        ),
        reasonMatch:
          key === "home"
            ? /published index\.html has no main heading/
            : new RegExp(`published ${escaped(file)} is empty`),
      },
    ];
    if (status) {
      cases.push({
        label: `${name}: wrong status fails naming the status even when the body equals the published document`,
        name,
        collected: passingPublicCollected({
          [key]: { status: 500, body: passingPublished()[key].document },
        }),
        reasonMatch: new RegExp(`${subject} returned 500, expected ${status}`),
      });
    }
    return cases;
  }),
)("$label", ({ collected, name, reasonMatch }) => {
  const result = observation(evaluateLivePublication(PUBLIC_INPUT, collected), name);
  expect(result.passed).toBe(false);
  expect(result.reason).toMatch(reasonMatch);
});

test("evaluating the same observations twice gives the same results", () => {
  const collected = passingPublicCollected();

  expect(evaluateLivePublication(PUBLIC_INPUT, collected)).toEqual(
    evaluateLivePublication(PUBLIC_INPUT, collected),
  );
});

test("every required observation is evaluated when the first one fails", () => {
  const results = evaluateLivePublication(
    PUBLIC_INPUT,
    passingPublicCollected({
      revision: { revision: "deadbeef" },
      nestedPath: { status: 200, body: "<h1>Wrong</h1>" },
    }),
  );
  expect(observation(results, "revision").passed).toBe(false);
  expect(observation(results, "nested-path").passed).toBe(false);
  expect(results.every((result) => typeof result.passed === "boolean")).toBe(true);
});

function named(results, name) {
  return results.filter((result) => result.name === name);
}

function failedReasons(input, collected, name) {
  return named(evaluateLivePublication(input, collected), name)
    .filter((result) => !result.passed)
    .map((result) => result.reason);
}

function expectAllPassed(input, collected, name) {
  const results = named(evaluateLivePublication(input, collected), name);
  expect(results.length).toBeGreaterThan(0);
  expect(results.filter((result) => !result.passed)).toEqual([]);
}

function expectFailures(input, collected, name, patterns) {
  const reasons = failedReasons(input, collected, name);
  expect(reasons).toHaveLength(patterns.length);
  patterns.forEach((pattern, index) => expect(reasons[index]).toMatch(pattern));
}

function withResponseHeader(path, name, value) {
  return passingPublicCollected({
    headerResponses: passingHeaderResponses().map((response) => {
      if (response.path !== path) {
        return response;
      }
      const headers = { ...response.headers, [name]: value };
      if (value === undefined) {
        delete headers[name];
      }
      return { path, headers };
    }),
  });
}

function withEveryResponseHeader(name, value) {
  return passingPublicCollected({
    headerResponses: passingHeaderResponses().map(({ path, headers }) => ({
      path,
      headers: { ...headers, [name]: value },
    })),
  });
}

function withHomePage(overrides) {
  return passingPublicCollected({ homePage: passingHomePage(overrides) });
}

function escaped(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("every declared security header missing or different on any response fails naming its path, the header and the value received", () => {
  for (const path of HEADER_PATHS) {
    for (const name of Object.keys(SECURITY_HEADERS)) {
      expectFailures(PUBLIC_INPUT, withResponseHeader(path, name, undefined), "security-header", [
        new RegExp(`^${escaped(path)} ${name} missing`),
      ]);
      expectFailures(
        PUBLIC_INPUT,
        withResponseHeader(path, name, "unsafe-value"),
        "security-header",
        [new RegExp(`^${escaped(path)} ${name} was "unsafe-value"`)],
      );
    }
  }
});

test("every response carrying the four declared security headers passes, for a public and a pre-production publication", () => {
  expectAllPassed(PUBLIC_INPUT, passingPublicCollected(), "security-header");
  expectAllPassed(PRE_PRODUCTION_INPUT, passingPreProductionCollected(), "security-header");
  expect(
    named(evaluateLivePublication(PUBLIC_INPUT, passingPublicCollected()), "security-header"),
  ).toHaveLength(16);
});

test("header values are compared without regard to letter case, spaces or directive order", () => {
  const rows = [
    ["strict-transport-security", "  INCLUDESUBDOMAINS ;max-age=31536000 "],
    ["x-content-type-options", " NoSniff "],
    ["x-frame-options", "deny"],
    ["referrer-policy", "Strict-Origin-When-Cross-Origin  "],
  ];
  for (const [name, value] of rows) {
    expectAllPassed(PUBLIC_INPUT, withEveryResponseHeader(name, value), "security-header");
  }
  const upperCaseName = withResponseHeader("/", "x-frame-options", undefined);
  upperCaseName.headerResponses[0].headers["X-Frame-Options"] = "DENY";
  expectAllPassed(PUBLIC_INPUT, upperCaseName, "security-header");
});

test("an unreadable or joined transport value fails naming what was received", () => {
  const rows = [
    [
      "strict-transport-security",
      "max-age=31536000; includeSubDomains, max-age=31536000; includeSubDomains",
    ],
    ["strict-transport-security", "max-age=abc"],
    ["strict-transport-security", ""],
    ["x-frame-options", "DENY, SAMEORIGIN"],
  ];
  for (const [name, value] of rows) {
    expectFailures(
      PUBLIC_INPUT,
      withResponseHeader("/partnerships", name, value),
      "security-header",
      [new RegExp(`^/partnerships ${name} was ${escaped(JSON.stringify(value))}`)],
    );
  }
});

test("a changed declaration changes what is expected", () => {
  const rows = [
    ["frameOptions", "SAMEORIGIN", "x-frame-options"],
    [
      "strictTransportSecurity",
      "max-age=63072000; includeSubDomains; preload",
      "strict-transport-security",
    ],
    ["referrerPolicy", "no-referrer", "referrer-policy"],
  ];
  for (const [key, value, name] of rows) {
    const input = { ...PUBLIC_INPUT, declaredHeaders: { ...DECLARED_HEADERS, [key]: value } };
    expectFailures(
      input,
      passingPublicCollected(),
      "security-header",
      HEADER_PATHS.map((path) => new RegExp(`^${escaped(path)} ${name} was`)),
    );
    expectAllPassed(input, withEveryResponseHeader(name, value), "security-header");
  }
});

test("the insecure redirect and the credential-gate probe are not judged for security headers", () => {
  const wrongHeaders = { "x-frame-options": "ALLOWALL", "referrer-policy": "unsafe-url" };
  const rows = [
    {
      insecure: {
        status: 301,
        headers: { location: `${PRE_PRODUCTION_ORIGIN}/`, ...wrongHeaders },
      },
    },
    {
      unauthorised: {
        status: 401,
        headers: { "www-authenticate": 'Basic realm="Elemwave staging"', ...wrongHeaders },
      },
    },
  ];
  for (const overrides of rows) {
    expectAllPassed(
      PRE_PRODUCTION_INPUT,
      passingPreProductionCollected(overrides),
      "security-header",
    );
  }
});

test("scripts and styles each answered 200 with their type pass, a media type carrying a charset or capitals included", () => {
  const rows = [
    [script({ contentType: "text/javascript" }), style()],
    [script({ contentType: "application/javascript; charset=utf-8" }), style()],
    [script({ contentType: "Text/JavaScript" }), style()],
    [script(), style({ contentType: "TEXT/CSS; charset=UTF-8" })],
  ];
  for (const assets of rows) {
    expectAllPassed(PUBLIC_INPUT, withHomePage({ assets }), "home-page-assets");
  }
});

test("a script or style answered with a wrong status, a wrong type or no answer fails naming the file, the status and the type", () => {
  const rows = [
    [
      { assets: [script({ status: 404, contentType: "text/html" }), style()] },
      /main-0a1b2c\.js answered 404 with type "text\/html"/,
    ],
    [
      { assets: [script({ contentType: "text/html" }), style()] },
      /main-0a1b2c\.js answered 200 with type "text\/html"/,
    ],
    [
      { assets: [script({ contentType: undefined }), style()] },
      /main-0a1b2c\.js answered 200 with no type/,
    ],
    [
      { assets: [script(), style({ status: 500 })] },
      /app-3d4e5f\.css answered 500 with type "text\/css"/,
    ],
    [
      { assets: [script(), style({ contentType: "text/plain" })] },
      /app-3d4e5f\.css answered 200 with type "text\/plain"/,
    ],
    [
      { assets: [style()], failedAssets: [{ url: SCRIPT_URL, kind: "script" }] },
      /main-0a1b2c\.js got no answer/,
    ],
    [
      { assets: [script()], failedAssets: [{ url: STYLE_URL, kind: "style" }] },
      /app-3d4e5f\.css got no answer/,
    ],
  ];
  for (const [overrides, pattern] of rows) {
    expectFailures(PUBLIC_INPUT, withHomePage(overrides), "home-page-assets", [pattern]);
  }
});

test("a page error fails naming the page and saying a script error was raised", () => {
  for (const pageErrors of [1, 3]) {
    expectFailures(PUBLIC_INPUT, withHomePage({ pageErrors }), "home-page-scripts", [
      /home page \(\/\) raised .*script error/,
    ]);
  }
  expectAllPassed(PUBLIC_INPUT, passingPublicCollected(), "home-page-scripts");
});

test("a home page that loaded no script or no style fails saying it loaded none", () => {
  const rows = [
    [[style()], [/loaded no script/]],
    [[script()], [/loaded no style sheet/]],
    [[], [/loaded no script/, /loaded no style sheet/]],
  ];
  for (const [assets, patterns] of rows) {
    expectFailures(PUBLIC_INPUT, withHomePage({ assets }), "home-page-assets", patterns);
  }
});

test("a file requested twice is judged each time and a failing answer fails the check", () => {
  expectAllPassed(
    PUBLIC_INPUT,
    withHomePage({ assets: [script(), script(), style()] }),
    "home-page-assets",
  );
  const rows = [
    { assets: [script(), script({ status: 404 }), style()] },
    { assets: [script(), style()], failedAssets: [{ url: SCRIPT_URL, kind: "script" }] },
  ];
  for (const overrides of rows) {
    expectFailures(PUBLIC_INPUT, withHomePage(overrides), "home-page-assets", [/main-0a1b2c\.js/]);
  }
});

test("several failures at once are each named by a result of their own", () => {
  const collected = withResponseHeader("/partnerships", "referrer-policy", undefined);
  collected.headerResponses[0].headers["x-frame-options"] = "SAMEORIGIN";
  collected.homePage = passingHomePage({
    assets: [script({ status: 404 }), style({ status: 404 })],
    pageErrors: 2,
  });

  expectFailures(PUBLIC_INPUT, collected, "security-header", [
    /^\/ x-frame-options was/,
    /^\/partnerships referrer-policy missing/,
  ]);
  expectFailures(PUBLIC_INPUT, collected, "home-page-assets", [
    /main-0a1b2c\.js answered 404/,
    /app-3d4e5f\.css answered 404/,
  ]);
  expectFailures(PUBLIC_INPUT, collected, "home-page-scripts", [/raised 2 script errors/]);
});
