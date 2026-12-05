# Accessibility Inspection

An automated scan of the site's public pages for definite accessibility failures, run as part of verification, so a regression in contrast, structure, naming or images cannot land unnoticed.

### Requirement: Verification inspects every public page for definite accessibility failures

Every verification run MUST inspect the home page, the contact page, the partnerships page, the team page, the privacy policy, the integrated policy, and a path that has no page, each in the state a visitor first sees, at a desktop width and again at a phone width of 375 by 812 CSS pixels, for accessibility failures a rule-based scan can determine without a person's judgement.

#### Scenario: Verification runs against a revision

- **WHEN** verification runs against a revision
- **THEN** it inspects the home page, the contact page, the partnerships page, the team page, the privacy policy, the integrated policy, and a path that has no page
- **AND** it inspects each of them at a desktop width and again at 375 by 812 CSS pixels
- **AND** each page is inspected as first shown, with no prior interaction

#### Scenario: The layout differs at phone width

- **WHEN** a page shows a different layout below the desktop width, such as a header whose navigation entries give way to a control that reveals them
- **THEN** that phone-width layout is inspected as well as the desktop one

### Requirement: Verification inspects for the WCAG 2.2 minimum target size

The inspection MUST check every covered page, at both widths, against WCAG 2.2 success criterion 2.5.8, a minimum target size of 24 by 24 CSS pixels with its spacing exception, on top of the checks it already makes, and a control failing it is a definite accessibility failure.

#### Scenario: A control is smaller than the minimum and too close to another

- **WHEN** a covered page, at either width, has a control smaller than 24 by 24 CSS pixels whose 24 pixel spacing circle meets another control
- **THEN** the verification run fails, naming the page, the width and the control

#### Scenario: An undersized control has room around it

- **WHEN** a control smaller than 24 by 24 CSS pixels has no other control within its 24 pixel spacing circle
- **THEN** it does not fail the run because of its size

### Requirement: No covered page scrolls sideways at phone width

Every covered page, as first shown at 375 by 812 CSS pixels, MUST be no wider than the window, so a visitor on a phone never pans sideways to read it.

#### Scenario: A page is wider than the window at phone width

- **WHEN** a covered page, as first shown at 375 by 812 CSS pixels, is wider than the window
- **THEN** the verification run fails, naming the page and both widths

#### Scenario: A page fits the window at phone width

- **WHEN** a covered page, as first shown at 375 by 812 CSS pixels, is no wider than the window
- **THEN** the verification run does not fail because of its width

### Requirement: Verification checks a visible focus indicator at every Tab stop

Every verification run MUST walk each covered page, as first shown, at the desktop width and in the `chromium` engine alone, from the top of the page with the Tab key through every Tab stop it offers, and MUST fail when a Tab stop focused with the keyboard looks exactly as it does unfocused, on the element and in the area just around it where an outline or ring is drawn. The walk ends when focus comes back to a stop it has already visited or leaves the page; a page the walk cannot finish, that offers no Tab stop, or that does not answer as the page it names (a success for each of the six pages, the not-found answer for the path with no page) fails the run rather than being walked under that name.

#### Scenario: A Tab stop looks the same focused and unfocused

- **WHEN** a covered page, at the desktop width in `chromium`, has a Tab stop that looks the same focused and unfocused
- **THEN** the verification run fails, naming the page and the element by its order in the walk, its role and its accessible name

#### Scenario: A Tab stop shows a visible difference when focused

- **WHEN** a Tab stop on a covered page, at the desktop width in `chromium`, looks different focused from unfocused, whether the site draws the difference or it is the browser's own default focus ring
- **THEN** that Tab stop does not fail the run

#### Scenario: Motion is not counted as a focus indicator

- **WHEN** part of a covered page, at the desktop width in `chromium`, changes by itself while a Tab stop is checked, such as a video, a moving strip or an image still loading
- **THEN** the change is not counted as that stop's focus indicator, and a stop that cannot be told from the motion fails the run

#### Scenario: A change between captures is not counted as a focus indicator

- **WHEN** a Tab stop on a covered page, at the desktop width in `chromium`, has no focus indicator, and part of the page changes by itself in the moment between the focused capture and the unfocused one, such as an element a timer changes
- **THEN** the verification run fails, because the stop's captures are compared again after that moment and it still looks the same focused and unfocused

#### Scenario: A covered path no longer opens its page

- **WHEN** a covered path, such as the team page's, stops resolving to its page and is served the not-found page instead
- **THEN** the verification run fails, naming the page and the path, rather than passing the not-found page's walk as that page's

#### Scenario: Focus comes back round

- **WHEN** the walk of a covered page, at the desktop width in `chromium`, reaches a Tab stop it has already visited, or focus leaves the page
- **THEN** the walk of that page ends, having checked every stop it visited once

#### Scenario: An exception excuses one Tab stop only

- **WHEN** an exception names one Tab stop on one covered page for the focus-indicator check, at the desktop width in `chromium`, and another stop on that page, or the same element on another page, has no visible indicator
- **THEN** the verification run fails

### Requirement: An exception excuses one element only

A finding of the scan or of the focus-indicator walk whose fix would change what a visitor sees MAY be accepted as an exception only for one element, on one page, at one width, for one failing check, and each exception MUST state its reason and the follow-up card that would change the look; an exception MUST NOT excuse a check for a whole page, for every page or for every width.

#### Scenario: An excepted element still fails the check

- **WHEN** the inspection or the focus-indicator walk reports a failing check for an element that an exception names for that page and width
- **THEN** that one finding does not fail the run

#### Scenario: Another element fails the same check

- **WHEN** another element on the same page fails the same check, or the excepted element fails it at the other width
- **THEN** the verification run fails

### Requirement: A definite accessibility failure fails the run

The inspection MUST fail the run when a covered page has insufficient contrast on ordinary text, no primary-content landmark or more than one, a skipped heading rank, an image conveying information with no text alternative, a control with no accessible name, or another definite accessibility failure the inspection reports.

#### Scenario: A covered page fails the inspection

- **WHEN** the inspection finds a definite accessibility failure on a covered page
- **THEN** the verification run fails

#### Scenario: A covered page passes the inspection

- **WHEN** every covered page has no definite accessibility failure
- **THEN** the verification run does not fail because of this inspection

### Requirement: A finding needing judgement does not fail the run

A finding the inspection cannot resolve without a person's judgement MUST NOT fail the run.

#### Scenario: The inspection reports a finding needing judgement

- **WHEN** the inspection reports a finding it cannot resolve without a person's judgement
- **THEN** the verification run does not fail because of that finding

### Requirement: A green verification run states the pages passed inspection

A verification run that passes MUST mean the covered pages passed this inspection, not only that the project's individual control and token checks passed.

#### Scenario: Verification passes

- **WHEN** a verification run passes
- **THEN** every covered page passed the accessibility inspection
