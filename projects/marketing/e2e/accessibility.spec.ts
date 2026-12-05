import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Every covered page is scanned as first shown at two widths: the chromium project's desktop width
// and a 375 by 812 phone width, where the header swaps its navigation row for the Open menu button.
// One browser engine is enough for a structural, name, contrast and target-size scan; the
// config restricts this file to the chromium project rather than skipping here at runtime.

interface CoveredPage {
  readonly path: string;
  readonly name: string;
}

type Width = "desktop" | "phone";

const HOME: CoveredPage = { path: "/", name: "the home page" };
const CONTACT: CoveredPage = { path: "/contact", name: "the contact page" };
const PARTNERSHIPS: CoveredPage = { path: "/partnerships", name: "the partnerships page" };
const TEAM: CoveredPage = { path: "/team", name: "the team page" };
const PRIVACY_POLICY: CoveredPage = { path: "/privacy-policy", name: "the privacy policy page" };
const INTEGRATED_POLICY: CoveredPage = { path: "/integrated-policy", name: "the integrated policy page" };
const NO_PAGE: CoveredPage = { path: "/this-page-does-not-exist", name: "a path with no page" };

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
      nodes: violation.nodes.filter((node) => !isExcepted(covered, width, violation.id, node.target.join(" "))),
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

test("the home page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, HOME, "desktop");
});
test("the contact page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, CONTACT, "desktop");
});
test("the partnerships page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, PARTNERSHIPS, "desktop");
});
test("the team page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, TEAM, "desktop");
});
test("the privacy policy page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, PRIVACY_POLICY, "desktop");
});
test("the integrated policy page at desktop width has no definite accessibility failure at rest", async ({
  page,
}) => {
  await expectNoDefiniteFailure(page, INTEGRATED_POLICY, "desktop");
});
test("a path with no page at desktop width has no definite accessibility failure at rest", async ({ page }) => {
  await expectNoDefiniteFailure(page, NO_PAGE, "desktop");
});

test.describe("at phone width", () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test("the home page at phone width has no definite accessibility failure at rest", async ({ page }) => {
    await expectNoDefiniteFailure(page, HOME, "phone");
  });
  test("the contact page at phone width has no definite accessibility failure at rest", async ({ page }) => {
    await expectNoDefiniteFailure(page, CONTACT, "phone");
  });
  test("the partnerships page at phone width has no definite accessibility failure at rest", async ({ page }) => {
    await expectNoDefiniteFailure(page, PARTNERSHIPS, "phone");
  });
  test("the team page at phone width has no definite accessibility failure at rest", async ({ page }) => {
    await expectNoDefiniteFailure(page, TEAM, "phone");
  });
  test("the privacy policy page at phone width has no definite accessibility failure at rest", async ({ page }) => {
    await expectNoDefiniteFailure(page, PRIVACY_POLICY, "phone");
  });
  test("the integrated policy page at phone width has no definite accessibility failure at rest", async ({
    page,
  }) => {
    await expectNoDefiniteFailure(page, INTEGRATED_POLICY, "phone");
  });
  test("a path with no page at phone width has no definite accessibility failure at rest", async ({ page }) => {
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
