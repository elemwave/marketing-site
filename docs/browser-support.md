# Supported browsers

The site is a static export, so support means the browsers whose rendering and
JavaScript the build targets and the browser suite exercises.

## Declared list

`browserslist` in [`projects/marketing/package.json`](../projects/marketing/package.json):

| Browser | From |
| :------ | :--- |
| Chrome  | 111  |
| Edge    | 111  |
| Firefox | 128  |
| Safari  | 16.4 |

Those baselines are what the build's output targets. Anything older may load and
is not supported.

## What the tests cover

`playwright.config.ts` configures four projects: `chromium`, `firefox`, `webkit`
and `mobile-chromium`, with three exclusions: `accessibility.spec.ts` and
`visual-regression.spec.ts` run on `chromium` only, and `nav-drawer.spec.ts` on
`mobile-chromium` only. Every other spec runs on all four. Chromium covers Chrome and Edge, which share an engine;
WebKit covers Safari.

The declared list is therefore wider than the tested set in one respect: it names
version floors, and the suite runs whichever version ships with the pinned
Playwright image rather than each floor. Testing every floor would need a browser
matrix service, which is more than a four-page site warrants. Testing each floor
is warranted once a defect is reported on a supported version older than the one
the pinned Playwright image ships. The difference is
recorded here because a list that reads as fully covered when it is not is worse
than a narrower one.

`e2e/accessibility.spec.ts` runs only under the `chromium` project: its scan's
failures live in a page's structure, names, contrast and target sizes, which do not
vary by rendering engine, so `firefox`, `webkit` and `mobile-chromium` exclude the
file through `testIgnore` rather than running and skipping it. The layout does vary
by width, so the file scans every page twice inside `chromium`, at the desktop width
and at 375 by 812, where the header shows its Open menu button, and checks at 375
that no page scrolls sideways. The file also walks every Tab stop of every page at
the desktop width inside `chromium`, failing a stop that looks the same focused and
unfocused. That walk is the one part where the engine matters, because each
engine draws its own default focus ring: the ring is checked in `chromium` alone
and not compared across engines, one engine being enough for a check of the site's
own focus styles. Comparing the ring across engines is
warranted when a focus-indicator defect specific to another engine is reported.

`e2e/visual-regression.spec.ts` runs only under the `chromium` project, and
`firefox`, `webkit` and `mobile-chromium` exclude it the same way: its baselines
are generated in the pinned Playwright image for desktop Chromium alone.

`e2e/nav-drawer.spec.ts` runs only under the `mobile-chromium` project, and
`chromium`, `firefox` and `webkit` exclude it the same way: `mobile-chromium` is
the only configured project narrower than the 761px breakpoint that shows the
Open menu button at all.

## Running them

```sh
make e2e
```

`make up-prod` serves the same production bundle the suite runs against, on the
port `make up` uses.

Playwright runs in its official image, pinned to the same version as
`@playwright/test`, because the browsers need system libraries the host is not
expected to carry.
