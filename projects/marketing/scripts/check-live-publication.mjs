import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateLivePublication } from "./evaluate-live-publication.mjs";

export async function collectPublicationObservations(
  input,
  { fetchLive, openLiveHomePage, readPublishedDocuments, readPublishedHeading },
) {
  const origin = input.origin.replace(/\/$/, "");
  const credentials = input.credentials;
  const insecureOrigin = origin.replace(/^https:/, "http:");

  const versionResponse = await fetchLive(`${origin}/version.json`, {
    credentials,
    followRedirects: true,
  });

  const insecure = await fetchLive(`${insecureOrigin}/`, { followRedirects: false });
  const nestedPath = await fetchLive(`${origin}/partnerships`, {
    credentials,
    followRedirects: true,
  });
  const notFound = await fetchLive(`${origin}/this-path-has-no-page`, {
    credentials,
    followRedirects: true,
  });
  const unauthorised = await fetchLive(`${origin}/`, { followRedirects: true });
  const homePage = await openLiveHomePage({ origin, credentials });
  const documents = await readPublishedDocuments(input.exportDirectory);
  const published = {
    ...documents,
    home: { ...documents.home, heading: await readPublishedHeading(documents.home.document) },
  };

  return {
    revision: { revision: readRevision(versionResponse.body) },
    homePage,
    insecure,
    nestedPath,
    notFound,
    unauthorised,
    searchExclusion: { headers: homePage.headers ?? {} },
    headerResponses: [
      { path: "/", headers: homePage.headers },
      { path: "/version.json", headers: versionResponse.headers },
      { path: "/partnerships", headers: nestedPath.headers },
      { path: "/this-path-has-no-page", headers: notFound.headers },
    ],
    published,
  };
}

export async function runPublicationCheck(input, ports) {
  const collected = await collectPublicationObservations(input, ports);
  const results = evaluateLivePublication(input, collected);
  const failures = results.filter((result) => !result.passed);
  for (const failure of failures) {
    ports.log(`FAIL  ${failure.name}: ${failure.reason}`);
  }
  return failures.length === 0 ? 0 : 1;
}

export async function fetchLive(url, { credentials, followRedirects } = {}) {
  const headers = {};
  if (credentials?.username && credentials?.password) {
    const encoded = Buffer.from(`${credentials.username}:${credentials.password}`).toString(
      "base64",
    );
    headers.Authorization = `Basic ${encoded}`;
  }

  const response = await fetch(url, {
    redirect: followRedirects === false ? "manual" : "follow",
    headers,
  });

  const responseHeaders = {};
  response.headers.forEach((value, key) => {
    responseHeaders[key] = value;
  });

  return {
    status: response.status,
    headers: responseHeaders,
    body: await response.text(),
  };
}

const CSP_REFUSAL = /Content Security Policy|Refused to/i;

const ASSET_KINDS = { script: "script", stylesheet: "style" };

export function homePageFromBrowserResult({
  headers = {},
  heading,
  consoleMessages = [],
  assets = [],
  failedAssets = [],
  pageErrors = 0,
} = {}) {
  return {
    headers,
    heading: (heading ?? "").trim(),
    refusals: consoleMessages.filter((text) => CSP_REFUSAL.test(text)),
    assets,
    failedAssets,
    pageErrors,
  };
}

function ownAssetKind(origin, request) {
  return new URL(request.url()).origin === new URL(origin).origin
    ? ASSET_KINDS[request.resourceType()]
    : undefined;
}

function recordOwnAssets(page, origin) {
  const observed = { assets: [], failedAssets: [], pageErrors: 0 };
  // The browser aborts the body of a subresource answered with an error status
  // and then reports the request as failed too. A request that was answered is
  // judged by its answer, so only one that got none is a failure here.
  const answered = new WeakSet();
  page.on("response", (response) => {
    answered.add(response.request());
    const kind = ownAssetKind(origin, response.request());
    if (kind) {
      const contentType = response.headers()["content-type"];
      observed.assets.push({ url: response.url(), kind, status: response.status(), contentType });
    }
  });
  page.on("requestfailed", (request) => {
    const kind = ownAssetKind(origin, request);
    if (kind && !answered.has(request)) {
      observed.failedAssets.push({ url: request.url(), kind });
    }
  });
  page.on("pageerror", () => {
    observed.pageErrors += 1;
  });
  return observed;
}

async function launchChromium(importPlaywright) {
  let chromium;
  try {
    ({ chromium } = await (importPlaywright ?? (() => import("playwright")))());
  } catch {
    throw chromiumMissing();
  }

  try {
    return await chromium.launch();
  } catch {
    throw chromiumMissing();
  }
}

export async function openLiveHomePage({ origin, credentials } = {}, { importPlaywright } = {}) {
  const browser = await launchChromium(importPlaywright);

  try {
    const context = await browser.newContext({
      httpCredentials: credentials
        ? { username: credentials.username, password: credentials.password }
        : undefined,
    });
    const page = await context.newPage();
    const consoleMessages = [];
    page.on("console", (message) => {
      consoleMessages.push(message.text());
    });
    const observed = recordOwnAssets(page, origin);
    const response = await page.goto(new URL("/", origin).href, { waitUntil: "load" });
    const heading = await page.locator("h1").first().textContent();
    return homePageFromBrowserResult({
      headers: response?.headers() ?? {},
      heading,
      consoleMessages,
      ...observed,
    });
  } finally {
    await browser.close();
  }
}

// The documents of the export just published that the live pages are compared
// with. A missing file gives an undefined document, which the evaluator names.
const PUBLISHED_FILES = {
  home: "index.html",
  nestedPath: "partnerships.html",
  notFound: "404.html",
};

export function readPublishedDocuments(exportDirectory) {
  return Object.fromEntries(
    Object.entries(PUBLISHED_FILES).map(([key, file]) => [
      key,
      { file, document: readOptionalFile(join(exportDirectory, file)) },
    ]),
  );
}

function readOptionalFile(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}

// The main heading of a published document, read as the live side reads it:
// the first h1's DOM text, trimmed. Scripts are off and every request is
// refused, so only the document itself is read.
export async function readPublishedHeading(html, { importPlaywright } = {}) {
  if (html === undefined) {
    return "";
  }
  const browser = await launchChromium(importPlaywright);
  try {
    const context = await browser.newContext({ javaScriptEnabled: false });
    await context.route("**", (route) => route.abort());
    const page = await context.newPage();
    await page.setContent(html);
    const heading = await page.evaluate(() => document.querySelector("h1")?.textContent ?? "");
    return (heading ?? "").trim();
  } finally {
    await browser.close();
  }
}

function chromiumMissing() {
  return new Error(
    "Chromium is not installed. Run npx playwright install --with-deps chromium from projects/marketing.",
  );
}

const DECLARATION_PATH = resolve(
  import.meta.dirname,
  "..",
  "..",
  "..",
  "config",
  "security-headers.json",
);

function readDeclarationFile() {
  return JSON.parse(readFileSync(DECLARATION_PATH, "utf8"));
}

function declaredHeadersFrom({
  contentTypeOptions,
  strictTransportSecurity,
  frameOptions,
  referrerPolicy,
}) {
  return { contentTypeOptions, strictTransportSecurity, frameOptions, referrerPolicy };
}

export function readInputFromEnv(
  env = process.env,
  { readDeclaration = readDeclarationFile } = {},
) {
  const origin = env.SITE_URL;
  const intendedRevision = env.RELEASE_SHA;
  const environment = env.ENVIRONMENT;
  const exportDirectory = env.CHECKED_EXPORT_DIRECTORY;
  if (!origin || !intendedRevision || !environment) {
    throw new Error("SITE_URL, RELEASE_SHA and ENVIRONMENT are required");
  }
  if (!exportDirectory) {
    throw new Error("CHECKED_EXPORT_DIRECTORY is required: it names the export just published");
  }

  const environmentKind = environment === "staging" ? "pre-production" : "public";
  const credentials =
    environmentKind === "pre-production"
      ? {
          username: env.STAGING_BASIC_AUTH_USER,
          password: env.STAGING_BASIC_AUTH_PASSWORD,
        }
      : undefined;

  if (environmentKind === "pre-production" && (!credentials.username || !credentials.password)) {
    throw new Error(
      "STAGING_BASIC_AUTH_USER and STAGING_BASIC_AUTH_PASSWORD are required for staging",
    );
  }

  const declaredHeaders = declaredHeadersFrom(readDeclaration());
  return {
    origin,
    intendedRevision,
    environmentKind,
    credentials,
    declaredHeaders,
    exportDirectory,
  };
}

export async function main({
  env = process.env,
  fetchLive: fetchLivePort = fetchLive,
  openLiveHomePage: openLiveHomePagePort = openLiveHomePage,
  readPublishedDocuments: readPublishedDocumentsPort = readPublishedDocuments,
  readPublishedHeading: readPublishedHeadingPort = readPublishedHeading,
  log = console.error,
} = {}) {
  const input = readInputFromEnv(env);
  return runPublicationCheck(input, {
    fetchLive: fetchLivePort,
    openLiveHomePage: openLiveHomePagePort,
    readPublishedDocuments: readPublishedDocumentsPort,
    readPublishedHeading: readPublishedHeadingPort,
    log,
  });
}

function readRevision(body) {
  try {
    return JSON.parse(body).revision;
  } catch {
    return undefined;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(2);
    });
}
