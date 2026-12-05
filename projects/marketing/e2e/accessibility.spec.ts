import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Every covered page is scanned as first shown at two widths: the chromium project's desktop width
// and a 375 by 812 phone width, where the header swaps its navigation row for the Open menu button.
// Every covered page is also walked Tab stop by Tab stop at the desktop width, and each stop must
// look different focused from unfocused.
// One browser engine is enough for a structural, name, contrast and target-size scan, and for a
// check of the site's own focus styles; the browser's default focus ring differs between engines
// and is not compared across them. The config restricts this file to the chromium project rather
// than skipping here at runtime.
//
// The covered pages below are a named list, not read from the routes: a page added to the site is
// added here too, as the note beside NAV_ITEMS and LEGAL_PAGES in lib/site-content.ts says.

interface CoveredPage {
  readonly path: string;
  readonly name: string;
  /** The status the path answers with while it is the page it names: 200, unless it names a path with no page. */
  readonly status?: number;
}

type Width = "desktop" | "phone";

const HOME: CoveredPage = { path: "/", name: "the home page" };
const CONTACT: CoveredPage = { path: "/contact", name: "the contact page" };
const PARTNERSHIPS: CoveredPage = { path: "/partnerships", name: "the partnerships page" };
const TEAM: CoveredPage = { path: "/team", name: "the team page" };
const PRIVACY_POLICY: CoveredPage = { path: "/privacy-policy", name: "the privacy policy page" };
const INTEGRATED_POLICY: CoveredPage = {
  path: "/integrated-policy",
  name: "the integrated policy page",
};
const NO_PAGE: CoveredPage = {
  path: "/this-page-does-not-exist",
  name: "a path with no page",
  status: 404,
};

const PHONE_VIEWPORT = { width: 375, height: 812 };

/**
 * A finding accepted for one element, on one page, at one width, for one check, until the follow-up
 * card that would change what a visitor sees lands. Every other element, page, width and check is
 * still held to the scan.
 */
interface ScanException {
  readonly path: string;
  readonly width: Width;
  readonly check: string;
  readonly element: string;
  readonly reason: string;
  readonly followUp: string;
}

const EXCEPTIONS: readonly ScanException[] = [];

/**
 * axe-core's own default rule set, with WCAG 2.2's minimum target size (2.5.8) switched on by
 * name: it is the one WCAG 2.2 Level AA rule axe-core ships, and the default set leaves it off.
 */
async function definiteFailures(page: Page) {
  const results = await new AxeBuilder({ page })
    .options({ rules: { "target-size": { enabled: true } } })
    .analyze();
  return results.violations;
}

function isExcepted(covered: CoveredPage, width: Width, check: string, element: string) {
  return EXCEPTIONS.some(
    (exception) =>
      exception.path === covered.path &&
      exception.width === width &&
      exception.check === check &&
      exception.element === element,
  );
}

async function expectNoDefiniteFailure(page: Page, covered: CoveredPage, width: Width) {
  await page.goto(covered.path);

  const violations = (await definiteFailures(page))
    .map((violation) => ({
      ...violation,
      nodes: violation.nodes.filter(
        (node) => !isExcepted(covered, width, violation.id, node.target.join(" ")),
      ),
    }))
    .filter((violation) => violation.nodes.length > 0);

  const violationSummary = violations
    .map(
      (violation) =>
        `${violation.id} (${violation.description}): ${violation.nodes.length} node(s): ` +
        violation.nodes.map((node) => node.target.join(" ")).join(", "),
    )
    .join("\n");
  expect(violations, `${covered.name} at ${width} width:\n${violationSummary}`).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page, covered: CoveredPage) {
  await page.goto(covered.path);

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(
    scrollWidth,
    `${covered.name} at phone width is ${scrollWidth}px wide in a ${clientWidth}px window`,
  ).toBeLessThanOrEqual(clientWidth);
}

/** The check name a focus-indicator exception carries in `EXCEPTIONS`. */
const FOCUS_INDICATOR_CHECK = "focus-indicator";

/** The widest site outline sits 6 px outside its element; the browser's own ring sits inside 12 px. */
const FOCUS_CLIP_PADDING = 12;

/** About five times the Tab stops of the largest page: a walk that reaches it never came round. */
const MAX_TAB_PRESSES = 300;

/** Marks each stop the walk has visited with its walk order, so a stop met again ends the walk. */
const WALK_MARK = "data-focus-walk";

interface Clip {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface TabStop {
  readonly order: number;
  readonly description: string;
  readonly clip: Clip | null;
}

type StopVerdict =
  | "passes"
  | "no visible focus indicator on"
  | "changes by itself, so focus cannot be told from motion, on";

/**
 * Brings the page to a still, fully loaded state so a difference between captures can only come from
 * focus: instant scrolling (the site scrolls smoothly, which would still be moving at capture), fonts
 * and lazy images loaded and decoded, and every video paused and rewound.
 */
async function settlePage(page: Page) {
  await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (let top = 0; top < document.documentElement.scrollHeight; top += window.innerHeight) {
      window.scrollTo(0, top);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete));
  await page.evaluate(async () => {
    await Promise.all(
      Array.from(document.images).map((image) => image.decode().catch(() => undefined)),
    );
    for (const video of Array.from(document.querySelectorAll("video"))) {
      video.pause();
      video.currentTime = 0;
    }
  });
}

/**
 * Names the focused element by the first line of its accessible-name snapshot, `- role "name":` read
 * as `role "name"`, prefixed by its walk order so a repeated role and name stays unique.
 */
async function describeActiveElement(page: Page, order: number) {
  const snapshot = await page.locator(":focus").ariaSnapshot();
  const firstLine = snapshot.split("\n")[0].trim().replace(/^- /, "").replace(/:$/, "");
  const name =
    firstLine || (await page.evaluate(() => document.activeElement?.tagName.toLowerCase() ?? ""));
  return `#${order} - ${name}`;
}

/**
 * Presses Tab and returns the stop focus lands on, with its box padded and clamped to the window, or
 * null where focus leaves the page or comes back to a stop the walk has already visited.
 */
async function tabToNextStop(page: Page, order: number): Promise<TabStop | null> {
  await page.keyboard.press("Tab");
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  const box = await page.evaluate(
    ({ mark, order, padding }) => {
      const element = document.activeElement;
      if (!element || element === document.body || element.hasAttribute(mark)) {
        return undefined;
      }
      element.setAttribute(mark, String(order));
      const rect = element.getBoundingClientRect();
      const left = Math.max(0, rect.left - padding);
      const top = Math.max(0, rect.top - padding);
      const right = Math.min(window.innerWidth, rect.right + padding);
      const bottom = Math.min(window.innerHeight, rect.bottom + padding);
      const empty = rect.width === 0 || rect.height === 0 || right <= left || bottom <= top;
      return empty ? null : { x: left, y: top, width: right - left, height: bottom - top };
    },
    { mark: WALK_MARK, order, padding: FOCUS_CLIP_PADDING },
  );
  if (box === undefined) {
    return null;
  }
  return { order, description: await describeActiveElement(page, order), clip: box };
}

/**
 * Waits for every finite CSS transition and animation to end, so a focus ring still fading in or out is
 * not captured part-drawn. An animation that never ends, such as the partner strip, is left running.
 */
function finishTransitions(page: Page) {
  return page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

/**
 * Captures the clip focused by the Tab key, twice unfocused, and focused again by script, giving focus
 * back to the same stop so the next Tab carries on from it. The second focused capture comes after
 * both unfocused ones, so it brackets with the first the window in which a change could be mistaken
 * for an indicator.
 */
async function captureFocusPair(page: Page, stop: TabStop & { clip: Clip }) {
  const capture = async () => {
    await finishTransitions(page);
    return page.screenshot({ clip: stop.clip, animations: "disabled", caret: "hide" });
  };
  const focused = await capture();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const unfocused = await capture();
  const unfocusedAgain = await capture();
  await page.evaluate(
    ({ mark, order }) =>
      document.querySelector<HTMLElement>(`[${mark}="${order}"]`)?.focus({ preventScroll: true }),
    { mark: WALK_MARK, order: stop.order },
  );
  const focusedAgain = await capture();
  return { focused, unfocused, unfocusedAgain, focusedAgain };
}

/**
 * Two unfocused captures that differ fail the stop as motion. A stop fails as having no indicator when
 * either focused capture matches the unfocused one: a change landing between the first focused capture
 * and the first unfocused one makes those two differ, but the second focused capture, taken after the
 * change, still matches the unfocused state unless the stop draws an indicator.
 */
async function judgeStop(page: Page, stop: TabStop): Promise<StopVerdict> {
  if (!stop.clip) {
    return "no visible focus indicator on";
  }
  const { focused, unfocused, unfocusedAgain, focusedAgain } = await captureFocusPair(page, {
    ...stop,
    clip: stop.clip,
  });
  if (!unfocused.equals(unfocusedAgain)) {
    return "changes by itself, so focus cannot be told from motion, on";
  }
  return focused.equals(unfocused) || focusedAgain.equals(unfocusedAgain)
    ? "no visible focus indicator on"
    : "passes";
}

function isExceptedStop(covered: CoveredPage, verdict: StopVerdict, stop: TabStop) {
  return (
    verdict === "no visible focus indicator on" &&
    isExcepted(covered, "desktop", FOCUS_INDICATOR_CHECK, stop.description)
  );
}

/**
 * Opens a covered path and fails unless it answers with the status of the page it names, so a path that
 * stopped resolving, and is served the not-found page, is not walked under the covered page's name.
 */
async function openCoveredPage(page: Page, covered: CoveredPage) {
  const expected = covered.status ?? 200;
  const response = await page.goto(covered.path);
  expect(
    response?.status(),
    `${covered.name} at ${covered.path} could not be opened as that page: it answered with the wrong status, so the walk would not be of it`,
  ).toBe(expected);
}

/** Walks every Tab stop of a covered page and fails once, listing every stop without an indicator. */
async function expectVisibleFocusIndicators(page: Page, covered: CoveredPage) {
  await openCoveredPage(page, covered);
  await settlePage(page);

  const failures = new Map<string, string[]>();
  let visited = 0;
  let cameRound = false;
  for (let press = 1; press <= MAX_TAB_PRESSES && !cameRound; press++) {
    const stop = await tabToNextStop(page, visited + 1);
    if (!stop) {
      cameRound = true;
      continue;
    }
    visited++;
    const verdict = await judgeStop(page, stop);
    if (verdict !== "passes" && !isExceptedStop(covered, verdict, stop)) {
      failures.set(verdict, [...(failures.get(verdict) ?? []), stop.description]);
    }
  }

  const prefix = `${covered.name} at desktop width:`;
  expect(cameRound, `${prefix} could not be walked within ${MAX_TAB_PRESSES} Tab presses`).toBe(
    true,
  );
  expect(visited, `${prefix} offers no Tab stop`).toBeGreaterThan(0);
  const summary = [...failures].map(([reason, stops]) => [
    `${prefix} ${reason}:`,
    ...stops.map((stop) => `- ${stop}`),
  ]);
  expect([...failures.values()].flat(), summary.flat().join("\n")).toEqual([]);
}

test("the home page shows a visible focus indicator at every Tab stop", async ({ page }) => {
  await expectVisibleFocusIndicators(page, HOME);
});
test("the contact page shows a visible focus indicator at every Tab stop", async ({ page }) => {
  await expectVisibleFocusIndicators(page, CONTACT);
});
test("the partnerships page shows a visible focus indicator at every Tab stop", async ({
  page,
}) => {
  await expectVisibleFocusIndicators(page, PARTNERSHIPS);
});
test("the team page shows a visible focus indicator at every Tab stop", async ({ page }) => {
  await expectVisibleFocusIndicators(page, TEAM);
});
test("the privacy policy page shows a visible focus indicator at every Tab stop", async ({
  page,
}) => {
  await expectVisibleFocusIndicators(page, PRIVACY_POLICY);
});
test("the integrated policy page shows a visible focus indicator at every Tab stop", async ({
  page,
}) => {
  await expectVisibleFocusIndicators(page, INTEGRATED_POLICY);
});
test("a path with no page shows a visible focus indicator at every Tab stop", async ({ page }) => {
  await expectVisibleFocusIndicators(page, NO_PAGE);
});

test("the home page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, HOME, "desktop");
});
test("the contact page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, CONTACT, "desktop");
});
test("the partnerships page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, PARTNERSHIPS, "desktop");
});
test("the team page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, TEAM, "desktop");
});
test("the privacy policy page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, PRIVACY_POLICY, "desktop");
});
test("the integrated policy page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, INTEGRATED_POLICY, "desktop");
});
test("a path with no page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, NO_PAGE, "desktop");
});

test.describe("at phone width", () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test("the home page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, HOME, "phone");
  });
  test("the contact page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, CONTACT, "phone");
  });
  test("the partnerships page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, PARTNERSHIPS, "phone");
  });
  test("the team page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, TEAM, "phone");
  });
  test("the privacy policy page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, PRIVACY_POLICY, "phone");
  });
  test("the integrated policy page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, INTEGRATED_POLICY, "phone");
  });
  test("a path with no page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, NO_PAGE, "phone");
  });

  test("the home page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, HOME);
  });
  test("the contact page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, CONTACT);
  });
  test("the partnerships page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, PARTNERSHIPS);
  });
  test("the team page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, TEAM);
  });
  test("the privacy policy page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, PRIVACY_POLICY);
  });
  test("the integrated policy page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, INTEGRATED_POLICY);
  });
  test("a path with no page does not scroll sideways at phone width", async ({ page }) => {
    await expectNoSidewaysScroll(page, NO_PAGE);
  });
});
