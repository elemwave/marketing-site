import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import {
  collectPublicationObservations,
  fetchLive as defaultFetchLive,
  homePageFromBrowserResult,
  openLiveHomePage,
  readInputFromEnv,
  readPublishedDocuments,
  readPublishedHeading,
  runPublicationCheck,
} from "./check-live-publication.mjs";

const MARKETING_HEADLINE = "Know what your platform emits, withstands and reflects.";
const INTENDED_REVISION = "bed2859abc123";
const PUBLIC_ORIGIN = "https://www.elemwave.com";
const PRE_PRODUCTION_ORIGIN = "https://staging.elemwave.com";
const CREDENTIALS = { username: "reviewer", password: "secret" };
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
const SCRIPT_URL = `${PUBLIC_ORIGIN}/_next/static/chunks/main-0a1b2c.js`;
const STYLE_URL = `${PUBLIC_ORIGIN}/_next/static/css/app-3d4e5f.css`;

function passingHomePage({ headers, ...overrides } = {}) {
  return {
    heading: MARKETING_HEADLINE,
    headers: {
      "content-security-policy": "default-src 'self'; script-src 'self'",
      ...SECURITY_HEADERS,
      ...headers,
    },
    refusals: [],
    assets: [
      { url: SCRIPT_URL, kind: "script", status: 200, contentType: "application/javascript" },
      { url: STYLE_URL, kind: "style", status: 200, contentType: "text/css" },
    ],
    failedAssets: [],
    pageErrors: 0,
    ...overrides,
  };
}

function passingBodies() {
  return {
    "/version.json": {
      status: 200,
      headers: { ...SECURITY_HEADERS },
      body: JSON.stringify({ revision: INTENDED_REVISION }),
    },
    "/": { status: 200, body: `<h1>${MARKETING_HEADLINE}</h1>` },
    "/partnerships": {
      status: 200,
      headers: { ...SECURITY_HEADERS },
      body: "<h1>Partnerships Built On Technical Trust</h1>",
    },
    "/this-path-has-no-page": {
      status: 404,
      headers: { ...SECURITY_HEADERS },
      body: "<h1>Page not found</h1>",
    },
  };
}

// Published-export ports that agree with passingBodies() and passingHomePage().
function passingPublishedPorts() {
  const bodies = passingBodies();
  return {
    readPublishedDocuments: () => ({
      home: { file: "index.html", document: bodies["/"].body },
      nestedPath: { file: "partnerships.html", document: bodies["/partnerships"].body },
      notFound: { file: "404.html", document: bodies["/this-path-has-no-page"].body },
    }),
    readPublishedHeading: async () => MARKETING_HEADLINE,
  };
}

async function collectWithRecorder(
  input,
  { homePage, httpResponses, insecure, ...publishedPorts } = {},
) {
  const fetchCalls = [];
  const homeCalls = [];
  const fetchLive = async (url, options = {}) => {
    fetchCalls.push({ url, options });
    const parsed = new URL(url);
    if (parsed.protocol === "http:" && parsed.pathname === "/") {
      return (
        insecure ?? {
          status: 301,
          headers: { location: `${input.origin.replace(/\/$/, "")}/` },
          body: "",
        }
      );
    }
    const response = httpResponses?.[parsed.pathname] ?? passingBodies()[parsed.pathname];
    if (!response) {
      return { status: 500, headers: {}, body: `unhandled ${parsed.pathname}` };
    }
    return { status: response.status, headers: response.headers ?? {}, body: response.body };
  };
  const openLiveHomePage = async (args) => {
    homeCalls.push(args);
    return homePage ?? passingHomePage();
  };
  const collected = await collectPublicationObservations(input, {
    fetchLive,
    openLiveHomePage,
    ...passingPublishedPorts(),
    ...publishedPorts,
  });
  return { collected, fetchCalls, homeCalls };
}

function publicInput() {
  return {
    origin: PUBLIC_ORIGIN,
    intendedRevision: INTENDED_REVISION,
    environmentKind: "public",
    declaredHeaders: DECLARED_HEADERS,
  };
}

function preProductionInput() {
  return {
    origin: PRE_PRODUCTION_ORIGIN,
    intendedRevision: INTENDED_REVISION,
    environmentKind: "pre-production",
    credentials: CREDENTIALS,
    declaredHeaders: DECLARED_HEADERS,
  };
}

test("the collector requests the live paths and the http origin without following redirects", async () => {
  const { collected, fetchCalls, homeCalls } = await collectWithRecorder(publicInput());
  const paths = fetchCalls.map((call) => new URL(call.url).pathname);
  expect(paths).toContain("/version.json");
  expect(paths).toContain("/");
  expect(paths).toContain("/partnerships");
  expect(paths).toContain("/this-path-has-no-page");
  const insecureOrigin = PUBLIC_ORIGIN.replace(/^https:/, "http:");
  const insecure = fetchCalls.find((call) => call.url.startsWith(insecureOrigin));
  expect(insecure).toBeTruthy();
  expect(insecure.options.followRedirects).toBe(false);
  expect(homeCalls).toHaveLength(1);
  expect(homeCalls[0].origin).toBe(PUBLIC_ORIGIN);
  expect(collected.headerResponses).toEqual(
    ["/", "/version.json", "/partnerships", "/this-path-has-no-page"].map((path) => ({
      path,
      headers: path === "/" ? passingHomePage().headers : SECURITY_HEADERS,
    })),
  );
  expect(fetchCalls).toHaveLength(5);
});

test("pre-production authenticated requests send the shared credentials and the unauthorised probe sends none", async () => {
  const { fetchCalls, homeCalls } = await collectWithRecorder(preProductionInput(), {
    homePage: passingHomePage({ headers: { "x-robots-tag": "noindex, nofollow" } }),
  });
  const withAuth = (pathname) =>
    fetchCalls.find(
      (call) => new URL(call.url).pathname === pathname && call.url.startsWith("https:"),
    );
  expect(withAuth("/version.json").options.credentials).toEqual(CREDENTIALS);
  expect(withAuth("/partnerships").options.credentials).toEqual(CREDENTIALS);
  expect(withAuth("/this-path-has-no-page").options.credentials).toEqual(CREDENTIALS);
  const unauthorised = fetchCalls.find(
    (call) => call.url === `${PRE_PRODUCTION_ORIGIN}/` && !call.options.credentials,
  );
  expect(unauthorised).toBeTruthy();
  expect(homeCalls[0].credentials).toEqual(CREDENTIALS);
});

test("public-site requests send no credentials", async () => {
  const { fetchCalls, homeCalls } = await collectWithRecorder(publicInput());
  expect(fetchCalls.every((call) => !call.options.credentials)).toBe(true);
  expect(homeCalls[0].credentials).toBeUndefined();
});

test("a mock that returns the passing fixtures yields a successful CLI exit", async () => {
  const { exitCode, lines } = await runWithRecorder(publicInput(), {});
  expect(exitCode).toBe(0);
  expect(lines).toEqual([]);
});

test("a mock that returns a different revision yields a non-zero exit and prints that failure", async () => {
  const { exitCode, lines } = await runWithRecorder(publicInput(), {
    httpResponses: {
      ...passingBodies(),
      "/version.json": {
        status: 200,
        headers: SECURITY_HEADERS,
        body: JSON.stringify({ revision: "deadbeef" }),
      },
    },
  });
  expect(exitCode).not.toBe(0);
  expect(lines.some((line) => line.includes("revision") && line.includes("deadbeef"))).toBe(true);
  expectNoSecurityHeaderFailure(lines);
});

test("every failure is printed when several fail together", async () => {
  const { exitCode, lines } = await runWithRecorder(publicInput(), {
    httpResponses: {
      ...passingBodies(),
      "/version.json": {
        status: 200,
        headers: SECURITY_HEADERS,
        body: JSON.stringify({ revision: "deadbeef" }),
      },
      "/partnerships": { status: 200, headers: SECURITY_HEADERS, body: "<h1>Wrong page</h1>" },
    },
  });
  expect(exitCode).not.toBe(0);
  expect(lines.some((line) => line.includes("revision"))).toBe(true);
  expect(lines.some((line) => line.includes("nested-path"))).toBe(true);
  expectNoSecurityHeaderFailure(lines);
});

test("the home-page observation uses the injected page result rather than launching a browser", async () => {
  const { exitCode, lines } = await runWithRecorder(publicInput(), {
    homePage: passingHomePage({ heading: "Page not found" }),
  });
  expect(exitCode).not.toBe(0);
  expect(lines.some((line) => line.includes("home-page") && line.includes("Page not found"))).toBe(
    true,
  );
});

test("the collector hands the evaluator the published documents and the home heading read with scripts off and every request refused, and no heading from the other two", async () => {
  const exportDirectory = mkdtempSync(join(tmpdir(), "checked-export-"));
  const homeDocument = "<main><h1>Published heading</h1></main>";
  const notFoundDocument = "<h1>Not here</h1>";
  writeFileSync(join(exportDirectory, "index.html"), homeDocument);
  writeFileSync(join(exportDirectory, "404.html"), notFoundDocument);
  const standIn = headingReaderStandIn("\n  Published heading  \n");

  const { collected } = await collectWithRecorder(
    { ...publicInput(), exportDirectory },
    {
      readPublishedDocuments,
      readPublishedHeading: (document) =>
        readPublishedHeading(document, { importPlaywright: standIn.importPlaywright }),
    },
  );

  expect(collected.published).toEqual({
    home: { file: "index.html", document: homeDocument, heading: "Published heading" },
    nestedPath: { file: "partnerships.html", document: undefined },
    notFound: { file: "404.html", document: notFoundDocument },
  });
  expect(collected.nestedPath).not.toHaveProperty("heading");
  expect(collected.notFound).not.toHaveProperty("heading");
  expect(standIn.calls).toEqual([
    "launch",
    'newContext:{"javaScriptEnabled":false}',
    "route:**",
    "abort",
    "newPage",
    `setContent:${homeDocument}`,
    "evaluate",
    "close",
  ]);

  const callsBefore = standIn.calls.length;
  await expect(
    readPublishedHeading(undefined, { importPlaywright: standIn.importPlaywright }),
  ).resolves.toBe("");
  expect(standIn.calls).toHaveLength(callsBefore);
});

test("default fetchLive talks to a local mock and does not follow the insecure redirect", async () => {
  const requests = [];
  const { origin, close } = await listen((req, res) => {
    requests.push({ url: req.url, authorization: req.headers.authorization ?? null });
    if (req.url === "/") {
      res.writeHead(301, { location: "https://www.elemwave.com/" });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end("not used");
  });
  try {
    const result = await defaultFetchLive(`${origin}/`, { followRedirects: false });
    expect(result.status).toBe(301);
    expect(result.headers.location).toBe("https://www.elemwave.com/");
    expect(requests).toEqual([{ url: "/", authorization: null }]);
  } finally {
    await close();
  }
});

test("default fetchLive sends basic credentials when they are provided", async () => {
  const requests = [];
  const { origin, close } = await listen((req, res) => {
    requests.push(req.headers.authorization ?? null);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ revision: INTENDED_REVISION }));
  });
  try {
    const result = await defaultFetchLive(`${origin}/version.json`, { credentials: CREDENTIALS });
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body).revision).toBe(INTENDED_REVISION);
    const encoded = Buffer.from(`${CREDENTIALS.username}:${CREDENTIALS.password}`).toString(
      "base64",
    );
    expect(requests).toEqual([`Basic ${encoded}`]);
  } finally {
    await close();
  }
});

test("homePageFromBrowserResult keeps the heading and only CSP refusal messages", () => {
  const result = homePageFromBrowserResult({
    headers: { "content-security-policy": "default-src 'self'" },
    heading: `  ${MARKETING_HEADLINE}  `,
    consoleMessages: [
      "hello",
      "Refused to execute inline script because it violates the following Content Security Policy directive",
    ],
  });
  expect(result.heading).toBe(MARKETING_HEADLINE);
  expect(result).toMatchObject({ assets: [], failedAssets: [], pageErrors: 0 });
  expect(result.refusals).toEqual([
    "Refused to execute inline script because it violates the following Content Security Policy directive",
  ]);
});

test("openLiveHomePage fails clearly when Chromium is missing", async () => {
  await expect(
    openLiveHomePage(
      { origin: PUBLIC_ORIGIN },
      {
        importPlaywright: async () => ({
          chromium: {
            launch: async () => {
              throw new Error("browserType.launch: Executable doesn't exist");
            },
          },
        }),
      },
    ),
  ).rejects.toThrow(/Chromium is not installed/);
});

test("openLiveHomePage records only same-origin script and style responses with their status and content type, records a failed request, counts a page error raised mid-load keeping none of its text, registers its listeners before it navigates and still waits for load", async () => {
  const standIn = browserStandIn([
    ["response", browserResponse(SCRIPT_URL, "script", 200, "application/javascript")],
    ["response", browserResponse(STYLE_URL, "stylesheet", 404, "text/html")],
    [
      "response",
      browserResponse(`${PUBLIC_ORIGIN}/_next/static/media/logo.png`, "image", 200, "image/png"),
    ],
    ["response", browserResponse(`${PUBLIC_ORIGIN}/`, "document", 200, "text/html")],
    [
      "response",
      browserResponse("https://assets.calendly.com/widget.js", "script", 200, "text/plain"),
    ],
    [
      "requestfailed",
      browserRequest(`${PUBLIC_ORIGIN}/_next/static/chunks/late-9f8e7d.js`, "script"),
    ],
    ["requestfailed", browserRequest("https://assets.calendly.com/widget.css", "stylesheet")],
    ["pageerror", new Error("SyntaxError: secret page text")],
  ]);

  const result = await openLiveHomePage(
    { origin: PUBLIC_ORIGIN },
    { importPlaywright: standIn.importPlaywright },
  );

  expect(result.assets).toEqual([
    { url: SCRIPT_URL, kind: "script", status: 200, contentType: "application/javascript" },
    { url: STYLE_URL, kind: "style", status: 404, contentType: "text/html" },
  ]);
  expect(result.failedAssets).toEqual([
    { url: `${PUBLIC_ORIGIN}/_next/static/chunks/late-9f8e7d.js`, kind: "script" },
  ]);
  expect(result.pageErrors).toBe(1);
  expect(JSON.stringify(result)).not.toContain("secret page text");
  expect(result.heading).toBe(MARKETING_HEADLINE);
  expect(result.headers).toEqual(SECURITY_HEADERS);
  const navigation = standIn.calls.indexOf("goto");
  for (const event of ["response", "requestfailed", "pageerror"]) {
    expect(standIn.calls.indexOf(`on:${event}`)).toBeGreaterThan(-1);
    expect(standIn.calls.indexOf(`on:${event}`)).toBeLessThan(navigation);
  }
  expect(standIn.gotoOptions).toEqual({ waitUntil: "load" });
});

test("openLiveHomePage records a script or style answered 404 once, as an answer, because the browser then aborts its body and reports the request as failed too", async () => {
  const gone = browserResponse(
    `${PUBLIC_ORIGIN}/_next/static/chunks/gone-1a2b3c.js`,
    "script",
    404,
    "text/html",
  );
  const later = browserRequest(`${PUBLIC_ORIGIN}/_next/static/chunks/gone-1a2b3c.js`, "script");
  const standIn = browserStandIn([
    ["response", gone],
    ["requestfailed", gone.request()],
    ["requestfailed", later],
  ]);

  const result = await openLiveHomePage(
    { origin: PUBLIC_ORIGIN },
    { importPlaywright: standIn.importPlaywright },
  );

  expect(result.assets).toEqual([
    {
      url: `${PUBLIC_ORIGIN}/_next/static/chunks/gone-1a2b3c.js`,
      kind: "script",
      status: 404,
      contentType: "text/html",
    },
  ]);
  expect(result.failedAssets).toEqual([
    { url: `${PUBLIC_ORIGIN}/_next/static/chunks/gone-1a2b3c.js`, kind: "script" },
  ]);
});

function browserRequest(url, resourceType) {
  return { url: () => url, resourceType: () => resourceType };
}

function browserResponse(url, resourceType, status, contentType) {
  const request = browserRequest(url, resourceType);
  return {
    url: () => url,
    status: () => status,
    headers: () => ({ "content-type": contentType }),
    request: () => request,
  };
}

function browserStandIn(events) {
  const calls = [];
  const listeners = {};
  const standIn = { calls, gotoOptions: undefined };
  const page = {
    on: (event, listener) => {
      calls.push(`on:${event}`);
      listeners[event] = listener;
    },
    goto: async (url, options) => {
      calls.push("goto");
      standIn.gotoOptions = options;
      for (const [event, payload] of events) {
        listeners[event]?.(payload);
      }
      return { headers: () => ({ ...SECURITY_HEADERS }) };
    },
    locator: () => ({ first: () => ({ textContent: async () => MARKETING_HEADLINE }) }),
  };
  const browser = {
    newContext: async () => ({ newPage: async () => page }),
    close: async () => {},
  };
  standIn.importPlaywright = async () => ({ chromium: { launch: async () => browser } });
  return standIn;
}

// A browser stand-in for the published heading reader: it records each call,
// hands the route handler a route that records its abort, and answers the
// heading read with `heading`.
function headingReaderStandIn(heading) {
  const calls = [];
  const page = {
    setContent: async (html) => calls.push(`setContent:${html}`),
    evaluate: async () => {
      calls.push("evaluate");
      return heading;
    },
  };
  const context = {
    route: async (pattern, handler) => {
      calls.push(`route:${pattern}`);
      await handler({ abort: async () => calls.push("abort") });
    },
    newPage: async () => {
      calls.push("newPage");
      return page;
    },
  };
  const browser = {
    newContext: async (options) => {
      calls.push(`newContext:${JSON.stringify(options)}`);
      return context;
    },
    close: async () => calls.push("close"),
  };
  const importPlaywright = async () => ({
    chromium: {
      launch: async () => {
        calls.push("launch");
        return browser;
      },
    },
  });
  return { calls, importPlaywright };
}

const PRODUCTION_ENV = {
  SITE_URL: PUBLIC_ORIGIN,
  RELEASE_SHA: INTENDED_REVISION,
  ENVIRONMENT: "production",
  CHECKED_EXPORT_DIRECTORY: "out",
};

test("the checked export directory is required and handed on as exportDirectory", () => {
  const readDeclaration = () => DECLARED_HEADERS;
  expect(() =>
    readInputFromEnv(
      { ...PRODUCTION_ENV, CHECKED_EXPORT_DIRECTORY: undefined },
      { readDeclaration },
    ),
  ).toThrow(/CHECKED_EXPORT_DIRECTORY/);
  expect(readInputFromEnv(PRODUCTION_ENV, { readDeclaration }).exportDirectory).toBe("out");
});

test("readInputFromEnv hands on only the four declared header values from the declaration reader, and throws when that reader throws", () => {
  const declaration = {
    note: "a note",
    documentContentSecurityPolicy: "default-src 'self'",
    ...DECLARED_HEADERS,
  };
  const input = readInputFromEnv(PRODUCTION_ENV, { readDeclaration: () => declaration });
  expect(input.declaredHeaders).toEqual(DECLARED_HEADERS);
  const unreadable = () => {
    throw new Error("declaration unreadable");
  };
  expect(() => readInputFromEnv(PRODUCTION_ENV, { readDeclaration: unreadable })).toThrow(
    "declaration unreadable",
  );
});

test("readInputFromEnv reads the declared header values from config/security-headers.json by default", () => {
  const declaration = JSON.parse(
    readFileSync(resolve(import.meta.dirname, "../../../config/security-headers.json"), "utf8"),
  );
  expect(() => readInputFromEnv(PRODUCTION_ENV)).not.toThrow();
  expect(readInputFromEnv(PRODUCTION_ENV).declaredHeaders).toEqual({
    contentTypeOptions: declaration.contentTypeOptions,
    strictTransportSecurity: declaration.strictTransportSecurity,
    frameOptions: declaration.frameOptions,
    referrerPolicy: declaration.referrerPolicy,
  });
});

function expectNoSecurityHeaderFailure(lines) {
  expect(lines.filter((line) => line.includes("security-header"))).toEqual([]);
}

async function runWithRecorder(input, options) {
  const lines = [];
  const { fetchLive, openLiveHomePage } = portsFromRecorder(input, options);
  const exitCode = await runPublicationCheck(input, {
    fetchLive,
    openLiveHomePage,
    ...passingPublishedPorts(),
    log: (line) => lines.push(line),
  });
  return { exitCode, lines };
}

function portsFromRecorder(input, options) {
  const fetchCalls = [];
  const fetchLive = async (url, requestOptions = {}) => {
    fetchCalls.push({ url, options: requestOptions });
    const parsed = new URL(url);
    if (parsed.protocol === "http:" && parsed.pathname === "/") {
      return {
        status: 301,
        headers: { location: `${input.origin.replace(/\/$/, "")}/` },
        body: "",
      };
    }
    const response = options.httpResponses?.[parsed.pathname] ?? passingBodies()[parsed.pathname];
    return { status: response.status, headers: response.headers ?? {}, body: response.body };
  };
  const openLiveHomePage = async () => options.homePage ?? passingHomePage();
  return { fetchLive, openLiveHomePage, fetchCalls };
}

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise((closed) => server.close(closed)),
      });
    });
  });
}
