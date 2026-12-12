import { expect, test, type Browser, type Locator, type Page, type Route } from "@playwright/test";
import { routeChallengeVideosToFixture } from "./fixtures/challenge-video";

/**
 * The "The challenges" and "Our Solution" sections' states that jsdom cannot
 * observe: a picture that fails to load, a picture still on its way, a
 * reload, and how their rows of tabs lay out.
 */
const STILL_ITEM = "Multilayer surface impedances";
const STILL_PICTURE = "**/images/solution-multilayer-surface-impedances.webp";
const MIN_PICTURE_HEIGHT = 220;
const MAX_PICTURE_HEIGHT = 460;

const section = (page: Page) => page.locator("#software");
const problems = (page: Page) => page.locator("#problems");

const heightOf = (locator: Locator) => locator.evaluate((el) => el.getBoundingClientRect().height);

const stillItem = (page: Page, item = STILL_ITEM) => {
  const card = section(page);
  return {
    title: card.getByRole("heading", { level: 3, name: item }),
    firstParagraph: card.locator("h3 ~ p").first(),
    picture: card.getByRole("img", { name: `${item} screenshot` }),
  };
};

/**
 * Chooses an item in its section (Our Solution unless told otherwise). The
 * picture tests open the page before its scripts need have run, so a click can
 * land before the tab has a handler; the click is repeated until the tab
 * reports it is chosen.
 */
const chooseItem = (page: Page, item: string, inSection = section) => {
  const tab = inSection(page).getByRole("button", { name: item, exact: true });
  return expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
};

/** Chooses a still-picture Our Solution item. */
const chooseStillItem = (page: Page, item = STILL_ITEM) => chooseItem(page, item);

/** The items EWM-185 and EWM-184 add, the two services last in Our Solution, and their computer-generated pictures. */
const MATERIAL_ITEM = "Material characterisation service";
const MATERIAL_PICTURE = "**/images/solution-material-characterisation.webp";
const SIMULATION_ITEM = "Simulation service";
const SIMULATION_PICTURE = "**/images/solution-simulation-service.webp";
const SERVICE_ITEMS = [
  { item: MATERIAL_ITEM, glob: MATERIAL_PICTURE },
  { item: SIMULATION_ITEM, glob: SIMULATION_PICTURE },
];

/** What a visitor finds in a section before choosing anything: the titles, pictures and tabs shown as chosen. */
const shownInSection = async (card: Locator) => ({
  titles: await card.getByRole("heading", { level: 3 }).count(),
  pictures: await card.getByRole("img", { name: / screenshot/ }).count(),
  pressed: await card.getByRole("button", { pressed: true }).count(),
  tabs: await card.getByRole("button").count(),
});

/** Both sections as a visitor finds them; with nothing chosen, tabs alone. */
const sectionsShown = async (page: Page) => ({
  problems: await shownInSection(problems(page)),
  software: await shownInSection(section(page)),
});

const TABS_ALONE = {
  problems: { titles: 0, pictures: 0, pressed: 0, tabs: 5 },
  software: { titles: 0, pictures: 0, pressed: 0, tabs: 11 },
};

/** Holds every request for the pictures matching `glob` until released. */
const holdPicture = async (page: Page, glob: string) => {
  let releaseHeld!: () => void;
  const released = new Promise<void>((resolve) => {
    releaseHeld = resolve;
  });
  await page.route(glob, async (route: Route) => {
    await released;
    await route.continue();
  });
  return { release: () => releaseHeld() };
};

test("shows no item in either section when the home page first loads, and moves nothing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  expect(await sectionsShown(page)).toEqual(TABS_ALONE);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("shows no item in either section before the page's scripts run", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");

  expect(await sectionsShown(page)).toEqual(TABS_ALONE);
  await context.close();
});

/**
 * Opens the item once with its picture and once with its picture failing, and
 * reports the picture area's height in each, once the title and text show.
 */
const pictureAreaWhenPictureFails = async (
  browser: Browser,
  page: Page,
  name: string,
  glob: string,
) => {
  await page.goto("/");
  await chooseStillItem(page, name);
  const measured = await heightOf(stillItem(page, name).picture);

  const failing = await browser.newPage({ viewport: page.viewportSize() });
  await failing.route(glob, (route) => route.abort());
  await failing.goto("/", { waitUntil: "domcontentloaded" });
  await chooseStillItem(failing, name);
  const item = stillItem(failing, name);

  await expect(item.title).toBeVisible();
  await expect(item.firstParagraph).toBeVisible();
  await expect(item.picture).toBeAttached();
  const failed = await heightOf(item.picture);
  await failing.close();
  return { measured, failed };
};

/**
 * Holds the item's picture, checks its title and text show at once, and
 * reports the picture area's height before and after the picture arrives.
 */
const pictureAreaWhilePictureArrives = async (page: Page, name: string, glob: string) => {
  const held = await holdPicture(page, glob);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await chooseStillItem(page, name);
  const item = stillItem(page, name);

  await expect(item.title).toBeVisible();
  await expect(item.firstParagraph).toBeVisible();
  const before = await heightOf(item.picture);

  held.release();
  await page.waitForLoadState("load");
  return { before, after: await heightOf(item.picture) };
};

test("keeps the item's title, text and picture area when its picture fails to load", async ({
  browser,
  page,
}) => {
  const { measured, failed } = await pictureAreaWhenPictureFails(
    browser,
    page,
    STILL_ITEM,
    STILL_PICTURE,
  );

  expect(failed).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);
  expect(Math.abs(failed - measured)).toBeLessThanOrEqual(1);
});

test("shows the item's title and text and holds the picture area before its picture arrives", async ({
  page,
}) => {
  const { before, after } = await pictureAreaWhilePictureArrives(page, STILL_ITEM, STILL_PICTURE);

  expect(before).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
});

/** The page's scroll position once a smooth scroll has come to rest. */
const settledScroll = async (page: Page) => {
  let last = Number.NaN;
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(() => window.scrollY);
        const settled = now === last;
        last = now;
        return settled;
      },
      { intervals: [150] },
    )
    .toBe(true);
  return last;
};

for (const { item, glob } of SERVICE_ITEMS) {
  test(`keeps ${item}'s title, text and picture area when its picture fails to load`, async ({
    browser,
    page,
  }) => {
    const { measured, failed } = await pictureAreaWhenPictureFails(browser, page, item, glob);

    expect(failed).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);
    expect(Math.abs(failed - measured)).toBeLessThanOrEqual(1);
  });

  test(`shows ${item}'s title and text and holds the picture area before its picture arrives`, async ({
    page,
  }) => {
    const { before, after } = await pictureAreaWhilePictureArrives(page, item, glob);

    expect(before).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);
    expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
  });

  test(`leaves the page where it is when the shown ${item} tab is chosen again`, async ({
    page,
  }) => {
    // Reduced motion makes the page's own CSS scroll at once, so the position read
    // is the one the page has reached and not a point part-way through a smooth
    // scroll, which WebKit can leave standing still before it carries on.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await chooseItem(page, item);
    const { title } = stillItem(page, item);
    await expect(title).toBeInViewport({ ratio: 1 });
    const tab = section(page).getByRole("button", { name: item, exact: true });
    const scrolled = await settledScroll(page);

    // The tab sits above the window once its item is in view, and a Playwright
    // click would first scroll it back into view: the click is delivered where
    // the page stands instead.
    await tab.dispatchEvent("click");

    await expect(tab).toHaveAttribute("aria-pressed", "true");
    await expect(title).toBeVisible();
    expect(await settledScroll(page)).toBe(scrolled);
  });
}

test("shows no item in either section after a reload", async ({ page }) => {
  await page.goto("/");
  await problems(page).getByRole("button", { name: "Lightning" }).click();
  await section(page).getByRole("button", { name: "HPC" }).click();
  await expect(problems(page).getByRole("button", { name: "Lightning" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(section(page).getByRole("button", { name: "HPC" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.reload();

  expect(await sectionsShown(page)).toEqual(TABS_ALONE);
});

test("shows no item in either section after the visitor leaves and comes back", async ({
  page,
}) => {
  await page.goto("/");
  await problems(page).getByRole("button", { name: "Lightning" }).click();
  await section(page).getByRole("button", { name: "HPC" }).click();
  await expect(section(page).getByRole("button", { name: "HPC" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.goto("/contact");
  await page.goBack();

  await expect(problems(page).getByRole("group")).toBeAttached();
  expect(await sectionsShown(page)).toEqual(TABS_ALONE);
});

test("keeps every tab of both sections apart and inside the screen at a desktop width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");

  for (const tabs of [problems(page).getByRole("button"), section(page).getByRole("button")]) {
    const boxes = await tabs.evaluateAll((buttons) =>
      buttons.map((button) => {
        const { left, right, top, bottom } = button.getBoundingClientRect();
        return { name: button.textContent ?? "", left, right, top, bottom };
      }),
    );
    for (const box of boxes) {
      expect(box.left, `${box.name} left edge`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.name} right edge`).toBeLessThanOrEqual(1280);
    }
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const overlap =
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1;
        expect(overlap, `${a.name} overlaps ${b.name}`).toBe(false);
      }
    }
  }
});

/**
 * On a laptop-sized window the Our Solution tabs wrap onto two rows and
 * the item card sits below the window when the tabs are in view, so a chosen
 * item must be brought into view or the click looks like nothing happened.
 */
const showSolutionTabs = async (page: Page) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto("/");
  await section(page)
    .getByRole("heading", { level: 2 })
    .evaluate((heading) => heading.scrollIntoView({ block: "start", behavior: "instant" }));
  return section(page).getByRole("group").getByRole("button").last();
};

test("brings the chosen Our Solution item into view when its tab is clicked", async ({ page }) => {
  const lastTab = await showSolutionTabs(page);

  await lastTab.click();

  await expect(section(page).getByRole("heading", { level: 3 })).toBeInViewport({ ratio: 1 });
  await expect(lastTab).toBeFocused();
});

test("brings the chosen Our Solution item into view when its tab is activated from the keyboard", async ({
  page,
}) => {
  const lastTab = await showSolutionTabs(page);

  await lastTab.focus();
  await page.keyboard.press("Enter");

  await expect(section(page).getByRole("heading", { level: 3 })).toBeInViewport({ ratio: 1 });
  await expect(lastTab).toHaveAttribute("aria-pressed", "true");
});

/**
 * On a phone the tabs used to be as wide as their labels, so the circles fell
 * into ragged rows at unrelated positions. Each tab now takes a third of the
 * row: circles share three column centres and a short last row is centred.
 */
const PHONE = { width: 393, height: 851 };

const circleBoxes = (tabs: Locator) =>
  tabs.evaluateAll((buttons) =>
    buttons.map((button) => {
      const tab = button.getBoundingClientRect();
      const circle = (button.firstElementChild as HTMLElement).getBoundingClientRect();
      const labelElement = button.children[1] as HTMLElement;
      const label = labelElement.getBoundingClientRect();
      return {
        labelLeft: label.left,
        labelRight: label.right,
        labelCentre: label.left + label.width / 2,
        labelAlign: getComputedStyle(labelElement).textAlign,
        name: button.textContent ?? "",
        width: tab.width,
        left: tab.left,
        right: tab.right,
        top: Math.round(tab.top),
        centre: circle.left + circle.width / 2,
      };
    }),
  );

test("stands both sections' circles in even rows of three on a phone", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");

  for (const group of [problems(page).getByRole("group"), section(page).getByRole("group")]) {
    const boxes = await circleBoxes(group.getByRole("button"));
    const groupBox = await group.evaluate((el) => {
      const { left, right } = el.getBoundingClientRect();
      return { left, right, middle: (left + right) / 2 };
    });

    for (const box of boxes) {
      expect(box.width, `${box.name} width`).toBeCloseTo(boxes[0].width, 0);
      expect(box.left, `${box.name} left edge`).toBeGreaterThanOrEqual(0);
      expect(box.right, `${box.name} right edge`).toBeLessThanOrEqual(PHONE.width);
      expect(box.labelLeft, `${box.name} label left edge`).toBeGreaterThanOrEqual(box.left - 0.5);
      expect(box.labelRight, `${box.name} label right edge`).toBeLessThanOrEqual(box.right + 0.5);
      expect(box.labelCentre, `${box.name} label centred under its circle`).toBeCloseTo(
        box.centre,
        0,
      );
      expect(box.labelAlign, `${box.name} label lines centred`).toBe("center");
    }

    const rows = [...new Set(boxes.map((box) => box.top))].map((top) =>
      boxes.filter((box) => box.top === top),
    );
    const fullRows = rows.slice(0, -1);
    expect(rows.length, "number of circle rows").toBe(Math.ceil(boxes.length / 3));
    for (const row of fullRows) {
      expect(row.map((box) => box.name).length, "circles in a full row").toBe(3);
      row.forEach((box, column) =>
        expect(box.centre, `${box.name} column centre`).toBeCloseTo(fullRows[0][column].centre, 0),
      );
    }
    const last = rows[rows.length - 1];
    const lastMiddle = (last[0].centre + last[last.length - 1].centre) / 2;
    expect(lastMiddle, "last row centred").toBeCloseTo(groupBox.middle, 0);
  }
});

/**
 * Waits until the page has stopped scrolling: the window's scroll position has stayed the same across 5 animation
 * frames running. Each tap on a circle picture scrolls the chosen item's card into view smoothly, and a tap aimed
 * while that scroll runs lands where the next circle was, not where it is.
 */
const scrollSettles = (page: Page) =>
  expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              let last = `${window.scrollX},${window.scrollY}`;
              let still = 0;
              let frames = 0;
              const frame = () => {
                const now = `${window.scrollX},${window.scrollY}`;
                still = now === last ? still + 1 : 0;
                last = now;
                frames += 1;
                if (still >= 5 || frames >= 60) resolve(still >= 5);
                else requestAnimationFrame(frame);
              };
              requestAnimationFrame(frame);
            }),
        ),
      { message: "the page stops scrolling" },
    )
    .toBe(true);

test("switches the shown item when a circle picture is tapped on a phone", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");

  for (const card of [problems(page), section(page)]) {
    const tabs = card.getByRole("group").getByRole("button");
    const count = await tabs.count();
    for (let i = count - 1; i >= 1; i--) {
      const tab = tabs.nth(i);
      const label = (await tab.textContent()) ?? "";
      await tab.locator("span").first().click();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
      await expect(card.getByRole("heading", { level: 3 })).toHaveText(label);
      await scrollSettles(page);
    }
  }
});

/** The own pictures: the item that shows each, the section it is in, its file, the name it gives it and its size in pixels. */
const OWN_PICTURES = {
  cable: {
    item: "Cable Solver",
    section,
    file: "solution-cable-solver.png",
    name: "Cable Solver screenshot: electric field around a five-wire cable cross-section",
    size: { width: 764, height: 734 },
  },
  radar: {
    item: "Radar cross section",
    section: problems,
    file: "problem-radar-cross-section.png",
    name: "Radar cross section screenshot: far-field detectors arranged around an aircraft model",
    size: { width: 1051, height: 841 },
  },
  fdtd: {
    item: "FDTD solver",
    section,
    file: "solution-fdtd-solver.png",
    name: "FDTD solver screenshot: grid definition around an aircraft model in Elemwave's FreeCAD workbench",
    size: { width: 1876, height: 849 },
  },
} as const;

type OwnPicture = (typeof OWN_PICTURES)[keyof typeof OWN_PICTURES];

const OWN_PICTURE_WIDTHS = [390, 1024, 1440];

/** What a visitor finds of an own picture in its item's card: its name, how it is fitted, its height and its surroundings. */
const ownPictureFacts = async (page: Page, own: OwnPicture) => {
  const picture = own.section(page).getByRole("img", { name: own.name });
  await expect(picture).toBeVisible();
  const facts = await picture.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      fit: style.backgroundSize,
      address: style.backgroundImage,
      height: element.getBoundingClientRect().height,
      insideControl: element.closest("a, button") !== null,
    };
  });
  const decoded = await page.evaluate(
    (address) =>
      new Promise<{ width: number; height: number } | null>((resolve) => {
        const image = new Image();
        image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
        image.onerror = () => resolve(null);
        image.src = address;
      }),
    facts.address.replace(/^url\("?/, "").replace(/"?\)$/, ""),
  );
  return { ...facts, decoded };
};

/** An own picture at one width, measured beside the still-picture item's picture area: the facts the test holds it to. */
const measureOwnPictureAt = async (page: Page, own: OwnPicture, width: number) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await chooseStillItem(page);
  const reference = await heightOf(stillItem(page).picture);

  await chooseItem(page, own.item, own.section);
  return { reference, facts: await ownPictureFacts(page, own) };
};

/** An own picture's item as a visitor finds it when the picture's file fails to load, beside its height when it loads. */
const openItemWhosePictureFails = async (browser: Browser, page: Page, own: OwnPicture) => {
  await page.goto("/");
  await chooseItem(page, own.item, own.section);
  const measured = await heightOf(own.section(page).getByRole("img", { name: own.name }));

  const failing = await browser.newPage({ viewport: page.viewportSize() });
  await failing.route(`**/images/${own.file}`, (route) => route.abort());
  await failing.goto("/", { waitUntil: "domcontentloaded" });
  await chooseItem(failing, own.item, own.section);
  return { failing, measured, card: own.section(failing) };
};

/** Chooses, in an own picture's section, the first item other than its own. */
const chooseAnotherItem = async (page: Page, own: OwnPicture) => {
  const labels = await own.section(page).getByRole("button").allTextContents();
  const other = labels.map((label) => label.trim()).find((label) => label !== own.item);
  if (!other) {
    throw new Error(`no item beside ${own.item}`);
  }
  await chooseItem(page, other, own.section);
};

for (const own of Object.values(OWN_PICTURES)) {
  test(`shows ${own.item}'s own picture whole, in the same area as another item's picture`, async ({
    page,
  }) => {
    for (const width of OWN_PICTURE_WIDTHS) {
      const { reference, facts } = await measureOwnPictureAt(page, own, width);

      expect(facts.fit, `${own.item} fit at ${width} px`).toBe("contain");
      expect(facts.address, `${own.item} file at ${width} px`).toContain(own.file);
      expect(
        Math.abs(facts.height - reference),
        `${own.item} height against the still-picture item at ${width} px`,
      ).toBeLessThanOrEqual(1);
      expect(facts.height, `${own.item} height at ${width} px`).toBeGreaterThanOrEqual(
        MIN_PICTURE_HEIGHT,
      );
      expect(facts.height, `${own.item} height at ${width} px`).toBeLessThanOrEqual(
        MAX_PICTURE_HEIGHT,
      );
      expect(
        facts.insideControl,
        `${own.item} picture inside a link or button at ${width} px`,
      ).toBe(false);
      expect(facts.decoded, `${own.item} file decoded at ${width} px`).toEqual(own.size);
    }
  });

  test(`keeps ${own.item}'s title, text and picture area when its own picture fails to load`, async ({
    browser,
    page,
  }) => {
    const { failing, measured, card } = await openItemWhosePictureFails(browser, page, own);

    await expect(card.getByRole("heading", { level: 3, name: own.item })).toBeVisible();
    await expect(card.locator("h3 ~ p").first()).toBeVisible();
    const picture = card.getByRole("img", { name: own.name });
    await expect(picture).toBeAttached();
    const height = await heightOf(picture);
    expect(height).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);
    expect(Math.abs(height - measured)).toBeLessThanOrEqual(1);
    await failing.close();
  });

  test(`holds ${own.item}'s picture area while its own picture is still on its way`, async ({
    page,
  }) => {
    const held = await holdPicture(page, `**/images/${own.file}`);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await chooseItem(page, own.item, own.section);
    const card = own.section(page);

    await expect(card.getByRole("heading", { level: 3, name: own.item })).toBeVisible();
    await expect(card.locator("h3 ~ p").first()).toBeVisible();
    const picture = card.getByRole("img", { name: own.name });
    const before = await heightOf(picture);
    expect(before).toBeGreaterThanOrEqual(MIN_PICTURE_HEIGHT);

    held.release();
    await page.waitForLoadState("load");
    expect(Math.abs((await heightOf(picture)) - before)).toBeLessThanOrEqual(1);
  });

  test(`shows ${own.item}'s own picture again after another item and after a reload`, async ({
    page,
  }) => {
    // The other item can be a video item, The Workbench first in Our Solution; the stand-in plays there, so the
    // next click does not wait on the browser decoding a real H.264 file.
    await routeChallengeVideosToFixture(page);
    await page.goto("/");
    await chooseItem(page, own.item, own.section);
    const first = await ownPictureFacts(page, own);

    await chooseAnotherItem(page, own);
    await chooseItem(page, own.item, own.section);
    const afterAnother = await ownPictureFacts(page, own);

    await page.reload();
    await chooseItem(page, own.item, own.section);
    const afterReload = await ownPictureFacts(page, own);

    for (const facts of [first, afterAnother, afterReload]) {
      expect(facts.address).toContain(own.file);
      expect(facts.decoded).toEqual(own.size);
    }
  });
}
