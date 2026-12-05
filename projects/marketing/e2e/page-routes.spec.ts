import { expect, test, type ConsoleMessage, type Page } from "@playwright/test";
import { routeChallengeVideosToFixture } from "./fixtures/challenge-video";

type RouteCase = {
  path: string;
  heading: string;
  aliases?: string[];
};

const MISSING_PATH = "/missing-page-for-route-test";

const ROUTES = [
  {
    path: "/",
    heading: "Know what your platform emits, withstands and reflects.",
  },
  { path: "/partnerships", heading: "Partnerships Built On Technical Trust" },
  {
    path: "/team",
    heading: "The people behind Elemwave",
    aliases: ["/team/"],
  },
  { path: "/contact", heading: "Contact us" },
  { path: "/integrated-policy", heading: "Integrated policy" },
  { path: "/privacy-policy", heading: "Privacy policy" },
  { path: MISSING_PATH, heading: "Page not found" },
] satisfies RouteCase[];

test("route table has no duplicate canonical paths", () => {
  const canonicalPaths = ROUTES.map(({ path }) =>
    path === "/" ? path : path.replace(/\/$/, ""),
  );

  expect(new Set(canonicalPaths).size).toBe(canonicalPaths.length);
});

/**
 * The missing path answers 404 by design, and some browsers log that failed
 * load of the page's own address as a console error (Chromium and WebKit do,
 * Firefox does not). That message is told by its meaning, not one browser's
 * wording: written from the requested address itself, reporting a not-found
 * answer. It is excused only while the test is on the missing path.
 */
function isOwnNotFoundLoad(message: ConsoleMessage, address: string): boolean {
  if (address !== MISSING_PATH) return false;
  const source = message.location().url;
  return (
    source !== "" &&
    new URL(source).pathname === MISSING_PATH &&
    /\b404\b|not found/i.test(message.text())
  );
}

/**
 * Collects what the browser reports as a script failure while the test has a
 * page open: an uncaught error, or a console message of type `error`. Each
 * becomes one sentence naming the address the test asked for, so a failure
 * says what broke and where without a re-run.
 */
function watchForScriptProblems(page: Page, address: string, problems: string[]) {
  page.on("pageerror", (error) => {
    problems.push(`page error at ${address}: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (isOwnNotFoundLoad(message, address)) return;
    problems.push(`console error at ${address}: ${message.text()}`);
  });
}

/**
 * The header's menu control is on every page, the not-found page included,
 * though CSS hides it from 761 px wide; an attribute selector finds it where a
 * role query, which skips hidden elements, would not.
 */
const MENU_CONTROL = 'button[aria-label="Open menu"]';

/**
 * Installed before the page's own scripts, so React finds it as it starts and
 * reports to it, as it does to the browser's React developer tools. React
 * calls `onPostCommitFiberRoot` once the effects of a commit have run, the
 * one report that says a page's mount effects are done; the page's React
 * attaches its props to an element while it renders, long before it commits,
 * and runs effects in a scheduler task of its own after the commit, so
 * neither an element's props nor a pause of one task shows it. This only
 * counts the reports, and changes nothing the page does.
 */
function reportReactEffectsRun() {
  const watch = { effectsRun: 0 };
  Object.assign(window, { __reactEffectsWatch: watch });
  Object.assign(window, {
    __REACT_DEVTOOLS_GLOBAL_HOOK__: {
      supportsFiber: true,
      isDisabled: false,
      renderers: new Map(),
      inject: () => 1,
      onCommitFiberRoot: () => {},
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {
        watch.effectsRun += 1;
      },
    },
  });
}

/**
 * Run in the page: whether the header's menu control belongs to a committed
 * React tree (a fiber of React's, walked up to the root it hangs from, that
 * root's current tree) whose effects have run and that has no work left.
 */
function scriptsHaveRunTheirEffects(menuControlSelector: string): boolean {
  const control = document.querySelector(menuControlSelector);
  const watch = (window as unknown as { __reactEffectsWatch?: { effectsRun: number } })
    .__reactEffectsWatch;
  if (!control || !watch || watch.effectsRun === 0) return false;

  type Fiber = {
    tag: number;
    return: Fiber | null;
    alternate: Fiber | null;
    stateNode: { current: Fiber; pendingLanes: number };
  };
  const key = Object.keys(control).find((name) => name.startsWith("__reactFiber$"));
  if (key === undefined) return false;

  let fiber = (control as unknown as Record<string, Fiber>)[key];
  while (fiber.return) fiber = fiber.return;
  const HOST_ROOT = 3;
  if (fiber.tag !== HOST_ROOT) return false;

  const root = fiber.stateNode;
  const committed = root.current === fiber || root.current === fiber.alternate;
  return committed && root.pendingLanes === 0;
}

/**
 * Waits until the page's scripts have taken over the pre-drawn page: React has
 * committed the tree the header's menu control belongs to, has run the effects
 * of that commit, and has no render left to do. No fixed pause, and no
 * animation frame: headless WebKit can take seconds to paint one. It holds
 * however slow the machine is, which a count of tasks or an element's props
 * do not: the planted mount-effect errors are seen with the CPU slowed twenty
 * times.
 */
async function waitUntilScriptsHaveTakenOver(page: Page) {
  await page.waitForLoadState("load");
  await expect(page.locator(MENU_CONTROL)).toBeAttached();
  await expect
    .poll(() => page.evaluate(scriptsHaveRunTheirEffects, MENU_CONTROL), {
      message: "the page's scripts never took over the pre-drawn header",
      // Polled often, not with the default back-off, so a page that takes
      // over just after a poll is not held for up to a second more.
      intervals: [50],
    })
    .toBe(true);
}

for (const { path, heading, aliases = [] } of ROUTES) {
  test(`${path} loads and presents its primary heading`, async ({ context }) => {
    const problems: string[] = [];

    try {
      for (const routePath of [path, ...aliases]) {
        // Each address gets a page of its own. Leaving a page for the next
        // address while Next is still prefetching its links makes WebKit
        // reject those requests as the page is torn down, an error no visitor
        // of the page being left ever meets.
        const page = await context.newPage();
        watchForScriptProblems(page, routePath, problems);
        await page.addInitScript(reportReactEffectsRun);
        await routeChallengeVideosToFixture(page);
        const response = await page.goto(routePath);

        expect(response).not.toBeNull();
        await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
        await waitUntilScriptsHaveTakenOver(page);
      }
    } finally {
      // Checked even when a step above failed: an error that takes the page
      // down also hides its heading, and the failure should name the error.
      expect(problems).toEqual([]);
    }
  });
}

test("/team frames each staff portrait to its own proportions, so cover crops nothing", async ({
  page,
}) => {
  await page.goto("/team");

  for (const name of [
    "Salvador G. García",
    "Luis D. Angulo",
    "José Díaz",
    "Amelia Rubio Bretones",
    "Rafael Gómez Martín",
    "Adrián Arce",
    "Carlos González",
  ]) {
    const portrait = page.getByRole("img", { name });
    await expect(portrait).toBeVisible();

    const box = await portrait.boundingBox();
    expect(box).not.toBeNull();

    // The seventh card sits far enough below the fold that the browser's
    // native `loading="lazy"` threshold leaves it unrequested until it is
    // scrolled into view; without this, its naturalWidth/naturalHeight stay
    // 0 in some browsers and the ratio below reads NaN.
    await portrait.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
      )
      .toBe(true);

    const natural = await portrait.evaluate((img: HTMLImageElement) => ({
      width: img.naturalWidth,
      height: img.naturalHeight,
    }));

    // A frame ratio matching the source image's own ratio is what makes
    // `object-fit: cover` crop nothing: the two scale together with no overflow.
    expect(box!.width / box!.height).toBeCloseTo(natural.width / natural.height, 2);
    await expect(portrait).toHaveCSS("object-position", "50% 0%");
  }
});

const FOOTER_OUTLINE_ROUTES = ["/", "/contact", "/partnerships", "/privacy-policy"];

for (const path of FOOTER_OUTLINE_ROUTES) {
  test(`${path} nests footer column headings under the Footer landmark`, async ({ page }) => {
    await page.goto(path);

    await expect(page.getByRole("contentinfo", { name: "Footer" })).toBeVisible();

    const footerOutline = await page
      .locator("footer h2, footer h3")
      .evaluateAll((headings) =>
        headings.map((heading) => ({
          level: Number(heading.tagName.substring(1)),
          name: heading.textContent?.trim().replace(/\s+/g, " "),
        })),
      );

    expect(footerOutline).toEqual([
      { level: 2, name: "Footer" },
      { level: 3, name: "Policies" },
      { level: 3, name: "Quick Links" },
      { level: 3, name: "Get In Touch" },
    ]);
  });
}
