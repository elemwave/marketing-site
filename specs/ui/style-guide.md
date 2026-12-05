# Style Guide

## Overview

Canonical design tokens and reusable primitives for the Elemwave marketing
website, mapped onto the Next.js + Tailwind v4 app in `projects/marketing/`.
All new marketing UI MUST use these tokens and primitives before introducing new
visual structures.

## Design tokens

### Sources analysed for the demo request action

`BookMeeting.tsx`, `PillButton.tsx`, `BookingTrigger.tsx`, `lib/cn.ts`,
`app/globals.css`, and `components/legal/prose.ts` supply the existing
spacing, white pill, focus and legal prose conventions. The demo action
reuses those conventions and adds no visual token.

The home call-to-action area has two peer navy panels: Book a Meeting and
Download a Demo. Each has its own heading, paragraph and action. A grid capped
at 1400px uses `repeat(auto-fit,minmax(min(100%,420px),1fr))` and a 24px gap,
placing equal panels side by side when space permits and stacking them on a
phone. This is intrinsic wrapping, with no new media breakpoint. Both panels
reuse the existing clipped glows, fluid padding, radius and typography.
Each action uses `min-w-[160px] justify-center` with `pillButtonClassName`.
Download a Demo remains a native new-tab anchor with an `sr-only` new-tab suffix.

Tokens are declared in `projects/marketing/app/globals.css` under `@theme` and
consumed as Tailwind utilities (e.g. `bg-navy-950`, `text-ink-muted`,
`font-heading`).

### Colour

| Token                | Value     | Usage                                                                               |
| -------------------- | --------- | ----------------------------------------------------------------------------------- |
| `--color-navy-950`   | `#020B1A` | Darkest navy — header, hero, footer backgrounds; active carousel dot; arrow buttons |
| `--color-navy-900`   | `#030F2A` | Hero CTA text                                                                       |
| `--color-navy-800`   | `#0F1E36` | Book-a-meeting gradient top, tab circle backing, header/book CTA text               |
| `--color-navy-700`   | `#122949` | Base link colour, book-a-meeting gradient bottom, arrow hover                       |
| `--color-blue-500`   | `#2A64B8` | Link hover                                                                          |
| `--color-surface`    | `#F5F7FA` | Light section background (software, science)                                        |
| `--color-ink`        | `#000000` | Section headings, underline bars, tab card titles, subtitles                        |
| `--color-ink-muted`  | `#6B6B6B` | Body/description/bullet text                                                        |
| `--color-blue-200`   | `#9FC3FF` | Nav and contact-panel link hover, on navy                                           |
| `--color-dot-idle`   | `#7a8490` | Inactive carousel dot                                                               |
| `--color-pill-hover` | `#dfe7f2` | Pill button hover background                                                        |

Colours used inline rather than as tokens, because no Tailwind utility applies
(gradients, glows) or an opacity modifier covers it:

| Value                                       | Usage                                                       |
| ------------------------------------------- | ----------------------------------------------------------- |
| `rgba(0,170,255,0.25 → 0.05 → transparent)` | Blue glow gradient (header, footer)                         |
| `rgba(59,89,129,1)`                         | Book-a-meeting upper glow                                   |
| `rgba(255,255,255,0.25)`                    | Book-a-meeting lower glow                                   |
| `rgba(2,1,1,0.33)`                          | Publication frame border (implemented as `border-black/30`) |

Text on navy uses white with an opacity modifier, not a token: `text-white/85`
(book-a-meeting paragraph), `text-white/75` (idle header nav links),
`text-white/70` (footer links, tagline), `text-white/55` (copyright, company
registration, contact detail labels).

Tab labels render at `#020101` in the design; the implementation uses `ink`
(`#000000`).

### Typography

- `--font-heading` → **Montserrat** (weights 400–700). Headlines, section titles,
  tab card titles, footer column titles.
- `--font-body` → **Inter** (weights 300–600). Body copy, buttons, bullets, links.
- Served from the repository through `next/font/local` in
  `projects/marketing/app/layout.tsx`, one variable Latin file per family kept
  in `projects/marketing/app/fonts/` with each family's licence text beside it
  (`montserrat-latin-wght-normal.woff2` from `@fontsource-variable/montserrat`
  5.3.0, `inter-latin-wght-normal.woff2` from `@fontsource-variable/inter`
  5.3.0), as CSS variables `--font-heading` / `--font-body`.
- The last-resort failure screen (`app/global-error.tsx`) replaces the root
  layout, so neither variable is set there and both tokens fall back to the
  browser default. Its `<html>` carries `font-sans`, so the visitor's own
  sans-serif stands in for both typefaces on that one screen.

Type scale. Headings are fluid — the figure after the slash is the clamp; smaller
copy stays fixed:

- Hero h1: `clamp(26px,3.5vw,44px)` / 600 / line-height 1.2 / letter-spacing 0.9px.
- Hero subheading: `clamp(16px,1.5vw,18px)` / 300 / line-height 1.7 /
  `text-white/85`, a `p` directly beneath the h1 — the partnerships lead style,
  so the site keeps one heading-over-lead pattern on the dark band.
- Contact h1: `clamp(28px,3.5vw,44px)` / 600 / line-height 1.2, no tracking. The
  28px floor is 2px above the hero's; treated as intentional, like the software
  vs science title delta below.
- Partnerships h1: `clamp(32px,5vw,60px)` / 600 / line-height 1.2 /
  letter-spacing 1px. Larger than either — it is a page title over a dark band
  with nothing competing with it.
- Partnerships lead paragraph: `clamp(16px,1.5vw,18px)` / 300 / line-height 1.7
  / `text-white/85`.
- Partnerships narrative h2: `clamp(26px,3.5vw,40px)` / 600 / line-height 1.25.
- Partnerships narrative body: 16px / line-height 1.75 / `ink-muted`. The 1.75
  is looser than the 1.7 used elsewhere for body copy; a two-paragraph column
  with no other furniture carries it.
- Team h1: `clamp(30px,4vw,48px)` / 600 / line-height 1.15.
- Team lead paragraph: 17px / line-height 1.7 / `ink-muted`.
- Staff-card name: Montserrat 19px / 600 / `ink`.
- Staff-card role: Montserrat 12px / 600 / letter-spacing 2px / uppercase /
  `blue-500`.
- Staff-card summary: 15px / line-height 1.65 / `ink-muted`.
- Section title h2: `clamp(30px,4.5vw,56px)` (software) and
  `clamp(30px,4.5vw,58px)` (science, letter-spacing `clamp(2px,0.5vw,5.7px)`).
- Tab card title: `clamp(26px,3.5vw,38px)` / 600 / letter-spacing 1px.
- Tab card subtitle: 16px / 600. "Usage:" label: 15px / 600.
- Book-a-meeting title: `clamp(26px,3.5vw,44px)` / 500 / letter-spacing
  `clamp(3px,0.7vw,8px)` / uppercase.
- Book-a-meeting paragraph: `clamp(16px,1.5vw,19px)` / 300 / line-height 1.6 /
  letter-spacing 1px.
- Body/description: 16px / line-height 1.7 / `ink-muted`.
- Contact secondary paragraph: 15px / line-height 1.7 / `ink-muted`.
- Contact detail label: Montserrat 12px / 600 / letter-spacing 2.5px /
  uppercase / `text-white/55`. Its value: 16px / line-height 1.6 / white.
- Header nav link: 14px / 500.
- Bullets: 15px / line-height 25px / `ink-muted`.
- Tab label: 14px / 600 active, 400 idle.
- Buttons: 14px / letter-spacing 0.3px, everywhere.
- Footer column titles: 15px / 600. Footer links and tagline: 14px.
- Copyright: 13px.
- Company registration (beneath the copyright): 12px / line-height 1.6.

### Radius

`24px` (pill buttons),
`--radius-card: 28px` (software card), `30px` (publication frame), `40px`
(book-a-meeting panel), `clamp(20px,3vw,32px)` (contact card), `20px`
(staff card), `12px` (tab card image), `3px` (heading underline bar), `50%`
(tab circles, dots, arrows).

The contact card's radius is a literal clamp, not a token — the same form
`BookMeeting` already uses. It MUST NOT be collapsed to `radius-card`: 28px sits
inside the clamp's range but is not the same value at any viewport but one.

### Shadow

- Card: `0 20px 50px -10px rgba(0,0,0,0.15)`.
- Tab circle: `0 12px 24px rgba(0,0,0,0.18)`.
- Publication frame: `4px 4px 17px 0 rgba(0,0,0,0.35)`.
- Arrow button: `0 6px 16px rgba(0,0,0,0.25)`.
- Staff card: `0 12px 32px -12px rgba(0,0,0,0.10)`.

### Glow (decorative)

Nine radial-gradient + blur accents, in seven places — **the hero has none**; the
glow above it belongs to the header. All are non-interactive
(`pointer-events:none`) and implemented as absolutely-positioned `<div>`s with
inline `background:radial-gradient(...)` and `filter:blur(...)` — no Tailwind
utility equivalent, so inline style is the sanctioned exception here.

| Placement                  | Geometry                                            | Blur | Gradient                                                                               |
| -------------------------- | --------------------------------------------------- | ---- | -------------------------------------------------------------------------------------- |
| Header                     | `bottom:-40px; left:-10%; width:120%; height:180px` | 20px | `ellipse at center`, `rgba(0,170,255,0.25)` → `rgba(0,170,255,0.05)` → transparent 70% |
| Footer                     | `bottom:-15px; left:-10%; width:120%; height:160px` | 18px | same as header                                                                         |
| Meeting/demo panel (upper) | `bottom:200px; left:-25%; width:160%; height:300px` | 30px | `ellipse at center 30%`, `rgba(59,89,129,1)` → transparent 75%                         |
| Meeting/demo panel (lower) | `bottom:-50px; left:10%; width:80%; height:160px`   | 18px | `ellipse at center`, `rgba(255,255,255,0.25)` → transparent 70%                        |
| Contact panel              | `bottom:-50px; left:-20%; width:140%; height:200px` | 24px | `ellipse at center`, `rgba(0,170,255,0.25)` → transparent 70%                          |
| Partner panel              | `bottom:-60px; left:-10%; width:120%; height:220px` | 24px | `ellipse at center`, `rgba(0,170,255,0.25)` → transparent 70%                          |

The contact panel glow has **two** stops, not the header and footer's three: it
drops straight from `rgba(0,170,255,0.25)` to transparent with no `0.05`
midpoint, so it reads tighter in a column that is only a third of the page wide.

Every glow is wider than its section (120–160%) and offset negatively, so each
overflows sideways and would widen the page. Each is contained by an ancestor that
clips: `Header` itself for the header glow (an overflow-hidden wrapper covering
exactly the header's bounds, so the glow never paints over whatever follows the
header; page files MUST NOT add navy or overflow wrappers to contain it), the footer, the
book-a-meeting panel, the partner panel, and — twice over — the contact panel's
own column and the card around it. Any new glow MUST sit inside a clipping
ancestor.

## Motion

Animation is plain CSS. The project has no animation dependency, and adding one
needs an ADR under `docs/aircury/capabilities/frontend.md` §6.

| Where            | What                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Duration                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| Partner marquee  | Linear translation of the logo strip by half its width, looping                                                                                                                                                                                                                                                                                                                                                                                        | 4s a card in a half (64s for four partners) |
| Challenge videos | Elemwave's own simulation videos in The challenges' picture area, published with the site: muted, looping, with no controls; mounted and downloaded only once the item is chosen, and never when reduced motion is requested, so the thumbnail stays and no content is lost; the thumbnail shows until the video plays; the video itself is a native button named `Pause …` or `Play …` that pauses and resumes it, as the partner strip's button does | The video's own length                      |
| Everything else  | Colour transitions on hover                                                                                                                                                                                                                                                                                                                                                                                                                            | 0.25s ease                                  |

The marquee renders its list in **two halves, end to end**, and translates by
exactly `-50%`. Each half repeats the list until it holds at least fifteen
cards, so a short list still fills a wide screen: four partners repeat four
times a half. The seam therefore lands where the second half's first item sits
under the first half's, and never shows. Every copy of the list after the first
is `aria-hidden`, so each partner is announced once.

**The duration sets distance travelled, not speed.** A longer strip covered in
the same time scrolls faster. The component therefore sets the duration inline
from the cards in a half, four seconds a card (`lib/partner-strip.ts`): the
source design ran nine logos in 36s and fifteen cards hold the same ~75px/s at
60s. The strip's length and pace stay the same whatever the number of
partners, and the 60s in the stylesheet is only the fallback for fifteen cards.

**Every animation MUST respect `prefers-reduced-motion`.** Continuous
horizontal motion is a vestibular trigger, and an animation that never ends is
the worst case of it. When motion is reduced:

- in-page destinations are reached without an animated scroll of the page;
- visitors who have not requested reduced motion keep the current animated
  in-page scroll;
- the marquee's animation is `animation: none` and the strip renders **static
  and still visible** — the logos do not disappear, they simply stop moving;

Reducing motion must never remove content. Anything that only exists while
something moves is a bug, not a preference.

**A visitor who has not set that preference MUST still be able to pause
movement from the page.** The moving surface itself is the pause/resume control:
the partner strip is a native button while motion is available.
Its accessible name switches between pause and resume. The button shows no
visible icon at rest, on hover, or while paused; a pointer cursor on hover is
the only sighted signal that the surface is interactive.
Visitor pause uses `animation-play-state: paused` so the strip stays at its
current offset — that freeze is the sighted feedback that motion has paused.
Reduced motion stays the operating-system stop (`animation: none` on the
marquee) and omits the pause/resume button, because resume must not start
movement against that preference. The home hero holds its heading and subheading
and has no motion, so it has no pause control.
**Turning the preference on live must not lose keyboard focus.** Where the
pause/resume button holds focus at the moment reduced motion is turned on,
removing it hands focus to the surviving region around it rather than letting
it fall to the document body. Per-surface detail lives in each page's
`spec.md`.

## Semantic usage rules

- Dark sections (header, hero, footer) use `navy-950`; white text/pills sit on top.
- Light content sections use `surface` (`#F5F7FA`) with `ink` headings and
  `ink-muted` body.
- Primary action is always the **white pill button**; never introduce a coloured
  primary button without updating this guide.
- Body copy is `ink-muted` on light, `text-white/70` on dark.
- Base link colour and its hover are declared once in `globals.css` under
  `@layer base`. They MUST stay inside that layer: an unlayered `a { }` rule
  outranks every Tailwind utility regardless of specificity, which would silently
  override any `text-*` class applied to a link.

## Core UI primitives

- **PillButton** — white rounded button, `font-body` 600, hover background
  `pill-hover`.
  One style for every call to action, header to book-a-meeting:
  24px radius, `clamp(16px,2.5vw,24px)` horizontal padding, 12px vertical,
  14px text, `0.3px` tracking.
  Renders an `<a>`;
  for `<button>` triggers reuse the exported `pillButtonClassName` constant
  so both share the exact class list.
  The contact panel's call to action reuses it **unchanged**: the source design
  asks for `13px 28px` padding there, and this rule wins over the design. The
  delta is 1px vertical and at most 4px horizontal, which does not justify a
  second pill geometry.
  Because `PillButton` renders a plain `<a href>`, it MUST NOT be pointed at a
  route: `@next/next/no-html-link-for-pages` is an error in this project and
  resolves routes from `app/`, so `href="/contact"` fails lint. Anchors
  (`#software`), `tel:` and `mailto:` are fine.
  The one exception is the last-resort failure screen's link home, a plain
  `<a href="/">` styled with `pillButtonClassName` under one line-scoped
  `eslint-disable-next-line @next/next/no-html-link-for-pages` comment that gives
  its reason: that screen stands in for a failed site-wide frame, so its way home
  is a full page load that does not depend on the client router. The page-level
  failure screen keeps `next/link`.
- **HeaderNav** — the primary navigation, one entry per page. 14px / 500,
  `clamp(18px,3vw,36px)` gap, inside `<nav aria-label="Primary">`. The entry for
  the current page carries `aria-current="page"`, and that attribute — not a
  conditional class — is the styling hook, so the visual state and the
  assistive-tech state cannot drift apart. Cross-page entries use `next/link`;
  same-page anchors stay plain `<a>`.

  It has two forms, chosen by the 761px breakpoint above:

  - **At and above 761px**, a flex row between the logo and the call to action.
  - **Below 761px**, a 42px control with a 10px radius, opening a **drawer**:
    a fixed panel against the right edge, `min(300px, 82vw)` wide, full height,
    `navy-950`, 24px padding, shadow `-20px 0 60px rgba(0,0,0,0.5)`, over a
    `rgba(2,11,26,0.6)` scrim with a 3px blur. Inside: a ✕ at the top right,
    then the entries at 17px / 500 with 14px vertical padding and a
    `rgba(255,255,255,0.12)` rule between them, then the call to action.

  The header's call to action stays in the header at **every** width; the
  header wraps it to a second row when it will not fit beside the logo and the
  control. The drawer carries its own copy, full width and 44px tall, because a
  drawer is a touch surface.

  Exactly one form is present at a time — the entries are never announced
  twice. The control carries `aria-expanded`; the drawer is a labelled, modal
  dialog: focus moves into it when it opens, and while it is open focus
  cannot reach any control outside it — the rest of the page is not an
  interactive surface for keyboard or assistive technology until the drawer
  closes. The scrim, the ✕, Escape, and choosing an entry all close it, and
  every one of those close paths returns focus to the control. Choosing
  Schedule a call inside the drawer also closes it; once the booking dialog
  it opened is itself closed, focus likewise returns to the control. The
  drawer is not rendered while closed, so its links leave the tab order with
  it, and the page behind it does not scroll while it is open. The control's
  icon is inline SVG, never a glyph character — the source design's `☰`
  renders inconsistently across platforms and cannot be stroked or sized like
  the rest of the iconography.

- **ContactDetail** — an uppercase label above its value, 6px apart, inside the
  navy contact panel. Rendered as `<dt>` / `<dd>` within one `<dl>`, which is
  what a run of label/value pairs is.
- **PartnerMarquee** — a continuously scrolling strip of partner logos on
  `navy-950`. Each logo sits in a white card, 16px radius, shadow
  `0 8px 20px -10px rgba(0,0,0,0.12)`, `14px 20px` padding; the logo box is
  `clamp(48px,7vw,76px)` tall by `clamp(110px,14vw,170px)` wide, `contain`.
  Cards are `clamp(48px,6vw,90px)` apart. The white card is what makes the
  logos legible on navy, including any mark that carries no alpha channel and
  the white parts of a mark.
  Motion, visitor pause, and reduced-motion behaviour are under "Motion"
  below. The strip itself is the pause/resume button while motion is available;
  do not add a separate pill or bespoke marquee control.
- **Booking dialog** — Calendly's own popup modal, deliberately outside the
  design system. It is the one surface on the site that does not use these
  tokens, so nothing here is ours to restyle. This is lifted when Calendly
  offers styling of its modal that can follow this guide, as
  [the booking dialog record](/specs/decisions/calendly-popup-modal-booking-dialog.md)
  says. As Calendly draws it:
  scrim `rgba(31,31,31,0.4)` with no blur;
  panel 80% wide between 900px and 1000px, 90% tall capped at 680px,
  square corners, no shadow, no title bar;
  below 975px it goes full width from 50px down.
  Close: Calendly's 19px white ✕, 25px from the top right (15px below 975px).
  Body: the scheduling iframe, filling the panel.
  Above 975px `globals.css` lifts the vendor's 680px cap
  with `max-height: none`, keeping its proportional `height: 90%`,
  so the scheduler's later steps fit instead of scrolling inside the iframe.
  The page behind is locked from scrolling while the modal is open.
  Its accent colour travels as `pageSettings.primaryColor`
  (mirrors `navy-700`; keep both in sync if the token changes).
  The trigger buttons that open it stay on `pillButtonClassName`.
- **SectionHeading** — centred Montserrat heading + 80×3px underline bar (18px
  below the title), optional description paragraph 32px below the bar. Reused by
  the challenges, software and science sections, and by the legal pages for their page title.
  The challenges, software and science sections supply their introductory descriptions.
  Software item text retains its own links, including opensemba/fdtd.
  The heading level is `h2` by default and `h1` when the heading is a whole page's
  title (`as="h1"`); the visual treatment is identical either way.
  The underline bar's colour is `dividerClassName`, defaulting to `bg-ink`
  for the light-background callers above; the Certifications section (on
  `navy-800`) is the one caller that overrides it, to `bg-white` — the
  default is not itself readable on a dark band.
- **Certification document pills** — `CertificationsSection`-local filled and
  outlined pill controls ("Certificate"/"Annex"), each with a small inline
  download-arrow SVG icon. Not `PillButton`: they sit on the certification
  card's white background, where `PillButton`'s single white-on-white style
  would be illegible. "Certificate" is filled `navy-800` with white text;
  "Annex" is outlined `navy-800` on white, transparent fill. Neither's fill
  or text colour changes on hover — both lift 1px and gain a soft blue
  shadow instead (`0 6px 16px rgba(42,100,184,0.35)`, 0.2s transition), and
  the site's global `a:hover` link colour never overrides either button's
  text. Both keep their text and icon high-contrast in both states. `24px`
  radius, `13px`/600 text — the same pill radius and button type scale as
  `PillButton`. Not promoted to `components/site/`: a two-button,
  one-section control with no second caller yet.
- **Card** — white, `radius-card`, card shadow, 48px padding.
- **TabCircle** — `clamp(80px,10vw,110px)` circle, 6px white border, tab-circle shadow, `navy-800`
  backing, image `cover` background; active state lifts −5px and shows a 60%
  underline with a 600 label. Transition 0.25s ease.
  `ItemTabs` renders one wrapping row of them, announced as one group, above
  the chosen item's card, which renders only once a tab is chosen (no card,
  frame or placeholder before then); "The challenges" ("Applications") and "Our Solution"
  ("Capabilities") each use it with their own items and selection.
  Activating a tab scrolls the item card into view (`block: "nearest"`), so
  a card below a wrapped row is never changed out of sight.
  Below `sm` (640px) each tab takes a third of the row (`calc((100% - 24px) / 3)`,
  12px column gap, 28px row gap) with its label centred and wrapping, so the
  circles stand in an even three-column grid with a short last row centred;
  from `sm` each tab is as wide as its label.
- **Dot** — 10px circle; active `navy-950`, idle `dot-idle`.
- **Arrow** — 44px `navy-950` circle, white 20px glyph, hover `navy-700`.

## Layout metrics

The layout is fluid: sizes are `clamp(min, preferred-vw, max)` rather than fixed,
so they scale continuously with the viewport instead of snapping at breakpoints.
There are no media queries. The `max` of each clamp is the desktop value.

Section padding (top / horizontal / bottom):

| Section                | Padding                                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header                 | `14px clamp(20px,4vw,56px)`                                                                                                                          |
| Contact                | `clamp(48px,7vw,96px) clamp(20px,4vw,56px)` (symmetric); card columns `clamp(32px,5vw,64px)`                                                         |
| Partnerships hero      | `clamp(48px,7vw,100px) clamp(20px,4vw,56px) clamp(56px,8vw,110px)`                                                                                   |
| Partner marquee        | `0 0 clamp(40px,5vw,64px)`; strip inset `clamp(24px,3vw,45px)`; pulled up under the hero by `clamp(-56px,-3vw,-40px)`                                |
| Partnerships narrative | `clamp(48px,7vw,96px) clamp(20px,4vw,56px)` (symmetric)                                                                                              |
| Become a partner       | `0 clamp(20px,4vw,56px) clamp(56px,8vw,100px)`; inner panel `clamp(48px,7vw,80px) clamp(24px,4.5vw,60px)`                                            |
| Hero                   | `clamp(28px,4vw,50px) clamp(20px,4vw,48px)` (symmetric)                                                                                              |
| Software               | `clamp(48px,7vw,88px) clamp(20px,4vw,56px) clamp(56px,8vw,110px)`                                                                                    |
| Science                | `clamp(24px,4vw,40px) clamp(20px,4vw,56px) clamp(56px,8vw,100px)`                                                                                    |
| Book a meeting         | `clamp(48px,6vw,80px) clamp(20px,4vw,56px) clamp(56px,8vw,100px)`; inner panel `clamp(48px,7vw,90px) clamp(24px,4.5vw,60px) clamp(56px,8.5vw,110px)` |
| Footer                 | `clamp(40px,5vw,64px) clamp(20px,6vw,88px) 32px`                                                                                                     |

Max widths: hero h1 780px · hero subheading 640px · section descriptions 820px · tab circle rows 1100px · software card 1240px ·
science carousel 1180px ·
publication frame 980px · meeting/demo grid 1400px (equal-width tracks,
no separate panel cap) · meeting/demo paragraphs 680px · contact
card 1100px · partnerships hero 1100px, its h1 760px, its lead 640px ·
partnerships narrative 1100px · partner panel 1100px, its paragraph 620px ·
footer container and copyright 1240px · footer tagline 320px.

Flexible columns (`flex-basis` + `min-width`), all wrapping:

| Block                | Basis       | Min width                     |
| -------------------- | ----------- | ----------------------------- |
| Hero text            | `1 1 440px` | `min(100%, 340px)`, max 700px |
| Software text        | `1 1 380px` | `min(100%, 320px)`            |
| Software image       | `1 1 480px` | `min(100%, 320px)`            |
| Contact intro        | `1 1 400px` | `min(100%, 320px)`            |
| Contact panel        | `1 1 360px` | `min(100%, 300px)`            |
| Partnerships heading | `1 1 380px` | `min(100%, 300px)`            |
| Partnerships prose   | `1 1 420px` | `min(100%, 300px)`            |
| Footer brand         | `2 1 280px` | 240px                         |
| Footer Policies      | `1 1 160px` | 150px                         |
| Footer Quick Links   | `1 1 180px` | 160px                         |
| Footer Get In Touch  | `1 1 220px` | 200px                         |

**The `min(100%, Xpx)` form on the hero, software, contact and partnerships
columns is load-bearing.** A
bare `min-width: 340px` cannot yield below 340px, so on a 375px viewport the
column plus its section padding exceeds the screen and the whole page gains a
horizontal scrollbar. Wrapping the floor in `min(100%, …)` lets it collapse to the
container width on narrow screens while still holding the column open on desktop.
The footer columns are narrow enough (150–240px) not to need it.

**The home hero is one column that keeps its former height wherever its
opening fits.** It holds the heading and the subheading, each centred across
and the pair centred down. Its band keeps the height it had while the former
headline stood alone in it over the space once kept for a picture box
(1024:572, at most 700px wide) and a `clamp(28px,4vw,48px)` gap. The band is a
named inline-size container (`@container/hero`). The heading item is a grid of
one `minmax(0,1fr)` column and the rows `1fr`, heading, `clamp(24px,3vw,36px)`,
subheading, `1fr`. While the band's content width is below `920px` plus
`clamp(28px,4vw,48px)`, the width at which a 440px text column and a 480px
picture column no longer fitted side by side, `.hero-former-height::before` in
`app/globals.css` spans every row of that grid: an invisible copy of the former
headline, set as the former h1 was, with `clamp(28px,4vw,48px) + min(100cqw,
700px) * 572 / 1024` (the gap and the picture box) as its bottom padding. Each
browser wraps the copy as it wrapped the former headline, so the item is as
tall as it was then in every engine; a line count fixed per width could not
be, because Firefox and WebKit broke that headline 5 to 13 viewport pixels
later than Chromium. The two `1fr` rows share the height the copy reserves
beyond the pair's, which centres the pair. The copy is generated content under
`visibility: hidden`: nothing paints it, and it is in neither the page's text
nor its accessibility tree. `100cqw` is the band's content width. It is a
minimum, not padding added around the content: where the opening needs more
room (the narrowest screens, enlarged text) the item and the band grow by only
that much. From the container width above up, no copy is laid out and the
band's minimum height `clamp(420px,55vw,700px)` sets the height on its own.

Heights: hero section min `clamp(420px,55vw,700px)`; below the container width
above, the heading item's invisible copy of the former headline holds the rest of its height. Software card
min 540px, tab card image
`clamp(220px,42vw,460px)`, publication image `clamp(240px,55vw,640px)`.

Gaps: `clamp(28px,4vw,48px)` (the gap term in the hero heading item's former-height copy), `clamp(20px,4vw,48px)` (between tab circles in a
row from `sm`; a section's single row group wraps onto further lines at the same gap; below `sm`
12px across and 28px down), `clamp(32px,4vw,48px)` (footer columns), `clamp(28px,3.5vw,44px)` (software
card columns), `clamp(24px,4vw,48px)` (science logo row), `clamp(24px,3vw,36px)`
(hero text stack, contact panel stack), `clamp(18px,3vw,36px)` (header nav),
`clamp(32px,5vw,72px)` (partnerships narrative columns),
`clamp(48px,6vw,90px)` (partner marquee cards), 20px (contact intro stack),
16px (header), 16px (partnerships narrative prose stack), 30px (book panel
stack), 18px (tab circle → label, software text stack), 0 (carousel dots: 24px
targets side by side, so the 10px circles sit 24px apart centre to centre),
6px (contact detail label → value).

**The header is three flex children — logo, nav, call to action.** The nav takes
`flex: 1` and centres its own contents, so it sits centred in the space between
the logo and the call to action. That is what `justify-content: space-between`
would give if the two flanking elements were the same width; `flex: 1` gives it
regardless of theirs.

Below 761px that row is replaced by the control described under HeaderNav. The
header keeps `flex-wrap`, so the call to action drops to a second row on the
narrowest viewports rather than being clipped by the band.

## Interaction states

- Links: base `navy-700`, hover `blue-500`; footer links `text-white/70` → white.
- Header nav: idle `text-white/75` → white; the current page `text-white` →
  `blue-200`. Both hooked off `aria-current="page"`.
- Contact panel phone and email: white → `blue-200`.
- Pill buttons: hover background `pill-hover`.
- Tab: active = lifted −5px, 600 label, 60% underline; idle = flat, 400 label, no
  underline. Both transition over 0.25s ease.
- Carousel: active dot filled `navy-950`; arrows hover to `navy-700`.

## Composition patterns

- **Page shell**: the root layout (`app/layout.tsx`) renders Header, the
  primary-content landmark and Footer around every route, including
  not-found — no page composes any of the three itself. A nested `(site)`
  route-group layout (`app/(site)/layout.tsx`) adds the organisation record
  for every page the sitemap lists; not-found stays outside that group, so
  it inherits the shell's chrome without the record. A page contributes only
  its own content sections and its own metadata.
- **Dark band** wraps header + hero in a single `navy-950` container.
- **Centred section**: heading + underline + optional description, then content, on
  `surface`.
- **Gradient CTA panel**: rounded navy gradient block
  (`linear-gradient(to bottom, navy-800, navy-700)`) with two layered glows and
  centred content.
- **Split contact card**: a white `overflow-hidden` card on `surface`, holding
  two wrapping flex columns — light intro on the left, a navy gradient panel on
  the right carrying its own contained glow. The panel reuses the Gradient CTA
  panel's `navy-800` → `navy-700` gradient, so this is a recomposition of
  existing parts rather than a new visual language.
- **Team staff grid**: a white section with a centred intro block and a wrapping
  row of 340px staff cards. Cards use a light border, a gentle shadow and a
  4:5 portrait area. The pattern is page-specific; do not promote it to
  `components/site/` until another page uses the same card semantics.
- **Footer**: 4-column flex (brand / Policies / Quick Links / Get In Touch) +
  centred copyright, with the company registration beneath it at 12px.
- **Page shell**: `body` is a full-viewport flex column (`display: flex;
flex-direction: column; min-height: 100dvh;`). The element that actually
  precedes `<footer>` — `main`, on every route including not-found, since the
  root layout supplies it uniformly — carries `flex: 1 1 auto` via the
  shared landmark's id selector `#main-content`, so on a page shorter than the
  viewport the content area's own background grows to meet the footer instead
  of leaving plain `body` background between them. That element's own last
  child (`#main-content > :last-child`) also carries `flex: 1 1
auto`, plus `display: flex; flex-direction: column; justify-content:
center;`, so the page's own visible content is centred within whatever
  leftover height it grows into, rather than left at the top of it with the
  growth reading as a second, unstyled gap below the content — this is the
  one rule every page sharing the shell relies on for that centring; no page
  component sets its own `justify-center` for it. The shared `Footer` still
  carries `margin-top: auto` (`mt-auto`) as a fallback anchor. On a page
  already taller than the viewport, there is no leftover space for any of
  these rules to consume, so its flow and the point the footer appears are
  the ones its own content sets.
  The last-resort failure screen is the one document the root layout does not
  frame: it supplies its own `<main id="main-content">`, so the same id rules
  centre its band in the viewport with no header or footer around it.
- **Not-found page**: a full-width `navy-950` section inside the page
  shell's landmark, holding a centred 760px content column — the
  partnerships h1 ramp in white, a `text-white/85` lead, and a white pill
  back to the home page. A recomposition of the partnerships hero's
  full-width band around a constrained column, not a new visual language.
  The band is `components/site/MessageBand.tsx`; the page passes its heading,
  its lead and its link.
- **Failure screens**: `components/site/FailureScreen.tsx`, the not-found
  page's `MessageBand` with the heading "Something went wrong", one sentence
  saying that reloading usually helps, and two pills side by side: a
  `<button>` carrying `pillButtonClassName` that reloads the document, and the
  link back to the home page. It is drawn in two places:
  - `app/error.tsx`, for a page whose own content fails: inside the page shell's
    landmark, between the header and the footer, with the link home through
    `next/link`;
  - `app/global-error.tsx`, for a failure of the site-wide frame itself: a
    document of its own with its own `main-content` landmark, a `font-sans`
    root, no header and no footer, and the link home as a plain anchor (see
    PillButton).
- **Prose page**: a single `surface` section holding one centred 820px reading
  column — the page title through `SectionHeading as="h1"`, then long-form copy.
  Body blocks are hand-classed from tokens, not from a typography plugin: section
  headings are Montserrat `clamp(20px,2.5vw,26px)` / 600 / `ink` with 40px above,
  paragraphs 16px / line-height 1.7 / `ink-muted` with 16px above, lists disc at a
  24px indent, inline emphasis is 600 weight lifted to `ink`, and inline links take
  the site link colours plus an underline at 2px offset. The class names
  live in `projects/marketing/components/legal/prose.ts`, following the same
  constant pattern as `footerLink` and `pillButtonClassName`. Used by the legal
  pages.

## Responsive conventions

- Sections use `flex-wrap` with `flex: 1 1 <basis>` and `min-width` so
  software card and footer columns stack on narrow viewports. The science logo
  row follows the same pattern with a `0` basis: its wrappers share the row width
  equally between a 170px `min-width` (below which the row wraps) and a 265px
  `max-width` (which bounds a short trailing row after wrapping), each holding a
  height-capped `<img>`.
- Everything scales fluidly via `clamp()` — padding, type, gaps, circle and image
  sizes. There are **no media queries and no breakpoints**, with exactly one
  documented exception, below. A new rule that snaps at a breakpoint would be
  inconsistent with the rest of the page.

### The one layout breakpoint: 761px, for the primary navigation

A collapsing navigation cannot be expressed without a breakpoint — something has
to decide when the entries give way to a control that reveals them. This is the
only width breakpoint in the site's own layout, and it exists for that reason
alone.

Two other media queries exist and are not layout breakpoints:

- `@media (min-width: 976px)` in `globals.css` lifts Calendly's own
  `max-height` cap on its popup. It styles vendor markup we do not control, at
  a width the vendor chose; it governs nothing of ours.
- `@media (prefers-reduced-motion: reduce)` stops the partner marquee with
  `animation: none` and reaches in-page destinations without an animated
  scroll. A preference query is not a breakpoint — it responds to the
  visitor, not the viewport. Visitor pause is a class on the strip, not
  this query.

The science logo row is sometimes described as an exception. It is not one: it
has no media query. Its wrap thresholds (660px at three logos, 900px at four,
1145px at five) emerge from `flex-basis` and `min-width` as the row runs out of
space, which is ordinary flex behaviour, not a snap.

The threshold comes from the source design, which switches at 760/761px, and it
clears the arithmetic comfortably: at 761px the padding leaves ~700px against
the ~511px the logo, three entries and the button need, leaving room for a
fourth entry. Below it the row cannot hold — at 375px the padding leaves 335px
while the logo (~126px) and three entries (~216px) already need ~358px.

The value is not a Tailwind default, so it is written as an arbitrary variant
(`min-[761px]:`) rather than rounded to `sm` or `md`, which would put the switch
somewhere the design did not choose.

The alternative was to let the header wrap into rows, which needs no breakpoint
and hides nothing. It is rejected because wrapping does not scale: at four or
five entries the header becomes a stack, and the navigation would have to
change anyway.

This exception does not generalise. Everything else on the site still scales
fluidly, and a second breakpoint needs its own justification, not this one.

- Column floors use `min(100%, Xpx)` so they collapse rather than force a
  horizontal scrollbar on narrow screens. See "Layout metrics".

## Accessibility-related visual conventions

- Background-image elements standing in for pictures (tab card screenshot,
  publication frame) use `role="img"` + `aria-label`; partner logos are real
  `<img>`s with `alt`. Both the partnerships strip and the science section take
  published names from the shared catalogue. Glows are `pointer-events:none`.
- Carousel arrows/dots carry `aria-label` ("Previous slide", "Go to slide N");
  the current dot also carries `aria-current="true"`.
- Tabs are real `<button>`s; the chosen tab is conveyed by weight + underline,
  and also carries `aria-pressed="true"` (the others `"false"`). Before any
  choice every tab carries `aria-pressed="false"` with no weight or underline.
- Both the software tabs and the science carousel hold a visually-hidden
  `role="status"` region that announces the newly-shown item title or
  publication caption when the visitor changes the selection (silent on
  first render and when the already-selected item is chosen again). The
  software tabs keep the region rendered from first paint, so the first
  choice is announced as well as later changes.
- Every Tab stop shows a visible focus indicator: the site's keyboard-only
  `focus-visible` outline where the control draws one (`VideoPicture`,
  `PartnerMarquee`'s button, the science paper link, the skip link), and
  otherwise the browser's own focus ring, which a control must not remove
  without drawing its own. The walk in `projects/marketing/e2e/accessibility.spec.ts`
  checks every Tab stop of every covered page at the desktop width and fails one
  that looks the same focused and unfocused.

## Known gaps and inconsistencies

- Section title sizes differ slightly (56px software vs 58px science); treated as
  intentional. Lifted when both section titles take one size.
- Colours are hex literals inherited from a WordPress theme, not a formal token
  system; this guide is the first canonical token layer. Lifted when every
  colour a component uses resolves to a token in `@theme`.
- The contact heading's underline bar is 64px and left-aligned, against
  `SectionHeading`'s 80px centred one. A variant, not a second primitive: the
  contact heading is an `h1` with a different ramp and no description slot, so
  serving both from one component would mean four props for one caller.
  Lifted when a second caller needs the contact heading's form, which makes one
  component for both worth its props.
- `ItemTabs` writes `rounded-[28px]` literally rather than using the
  `--radius-card` token that holds the same value, and this guide lists the book
  panel radius as a flat `40px` where the code clamps it. Pre-existing drift;
  new work should not copy either habit. Lifted when `ItemTabs` uses
  `--radius-card` and this guide records the book panel radius as the clamp the
  code applies.
- Logo assets are inconsistently trimmed: aspect ratios span 0.71–3.10, and some
  carry baked-in padding. Two — `logo-european-union.webp`
  and `logo-cost.webp` — have no alpha channel and render as opaque blocks on
  `surface`; neither is on the partner marquee. None of this is
  fixable in CSS. The partner marquee sidesteps it by putting every logo on a
  white card, which is why it does so, so a mark without transparency added
  later stays legible. Lifted when every logo asset is trimmed to its mark and
  carries an alpha channel.

## Strict reuse rules

- Use `PillButton`, `SectionHeading`, `Card`, `TabCircle`, `Dot`, `Arrow` before
  writing new markup for the same role.
- Do not hardcode colours/fonts/radii that already exist as tokens.
- New tokens must be added here first, then to `@theme`, before use.
