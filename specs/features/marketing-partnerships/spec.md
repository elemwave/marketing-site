# Marketing Partnerships

The partnerships page presents the collaborations the company's work rests on —
the aerospace and research organisations it has worked with — and invites new
ones. It carries the same site navigation and footer as every other page.

### Requirement: Partnerships page is publicly reachable

The system SHALL serve the partnerships page at its own path without
authentication.

#### Scenario: Visitor opens the partnerships path

- **WHEN** a visitor requests the partnerships path
- **THEN** the system responds successfully and renders the partnerships page

#### Scenario: Visitor requests the path without a file extension

- **WHEN** a visitor requests the partnerships path with or without a trailing
  slash
- **THEN** the system resolves it to the partnerships page rather than
  reporting it as missing

### Requirement: Partnerships page names the collaborating organisations

The partnerships page MUST present exactly four organisations as its partners
— Airbus, the Universidad de Granada, the Universitat Politècnica de
Catalunya and the Instituto Nacional de Técnica Aeroespacial — as their marks,
and MUST name the collaborating organisations in prose.

#### Scenario: Visitor looks at the partner marks

- **WHEN** the partnerships page has loaded
- **THEN** the partner marks are those of Airbus, the Universidad de Granada,
  the Universitat Politècnica de Catalunya and the Instituto Nacional de
  Técnica Aeroespacial, in that order
- **AND** each mark is labelled with its catalogue organisation name
- **AND** no two organisations share a label

#### Scenario: Visitor looks for other organisations' marks

- **WHEN** the partnerships page has loaded
- **THEN** no mark or label for any other organisation is present, including
  organisations whose marks appear elsewhere on the site as an author's
  affiliation

#### Scenario: Visitor reads the narrative

- **WHEN** the partnerships page has loaded
- **THEN** prose names the collaborating organisations and the initiatives they
  came from

### Requirement: Partner marks are shown without demanding attention

The partner marks SHALL be presented as a continuously moving strip, and that
movement MUST respect the visitor's stated motion preference.

#### Scenario: Visitor watches the strip

- **WHEN** the partnerships page has loaded
- **THEN** the strip of partner marks moves steadily and continuously, never
  reversing
- **AND** the sequence repeats without a visible break
- **AND** the strip never produces a horizontal scrollbar
- **AND** the visitor cannot step through the marks one by one; the strip is
  not a carousel

#### Scenario: The strip holds few marks

- **WHEN** the partnerships page is shown at any common viewport width, from a
  narrow phone to a wide desktop monitor
- **THEN** the strip shows marks across its whole width at every moment, never
  an empty stretch
- **AND** the strip travels at about the same pace however many marks the
  partner list holds, roughly 75 pixels per second on a wide screen
- **AND** the strip keeps the same height whether or not its pictures have
  arrived

#### Scenario: Visitor pauses the partner marks

- **WHEN** the strip has been moving automatically
- **THEN** the visitor can pause it by activating the strip itself
- **AND** hovering it without activating it does not pause it
- **AND** the strip stays still
- **AND** the partner marks remain visible

#### Scenario: Visitor resumes the partner marks

- **WHEN** the strip is paused
- **THEN** the visitor can resume its movement from the strip itself

#### Scenario: Visitor returns to the paused strip later

- **WHEN** the visitor reloads the page, or leaves and returns to it
- **THEN** the strip is moving, whether or not it was paused before

#### Scenario: Visitor prefers reduced motion

- **WHEN** the visitor's system asks for reduced motion
- **THEN** the strip does not move
- **AND** the partner marks remain visible
- **AND** the pause control is not presented

#### Scenario: Visitor enables reduced motion while the pause control is focused

- **WHEN** the visitor has keyboard focus on the strip's pause control
- **AND** the visitor's system then asks for reduced motion
- **THEN** the pause control is removed
- **AND** focus moves to the partnerships strip region rather than being lost
  from the page

#### Scenario: Assistive technology reads the strip

- **WHEN** the strip is read by assistive technology
- **THEN** each partner organisation is announced once, not repeated

#### Scenario: Visitor looks at a partner mark

- **WHEN** the partnerships page has loaded
- **THEN** the partner marks are not links

### Requirement: First-load picture fetching is limited to the first view

On first load, the partnerships page MUST ask the browser to fetch at high
priority only the pictures that are visible in the first view.

#### Scenario: Visitor first opens the partnerships page

- **WHEN** a visitor first opens the partnerships page
- **THEN** the page does not ask the browser to fetch at high priority partner
  marks that are off-screen in the strip
- **AND** the site mark may still be fetched promptly
- **AND** the footer mark is not fetched at high priority

#### Scenario: Visitor reaches the partner strip

- **WHEN** a visitor reaches the partner strip
- **THEN** the organisations' marks still appear
- **AND** the sequence still repeats without a visible break

#### Scenario: Visitor opens contact or a legal page

- **WHEN** a visitor first opens contact or a legal page
- **THEN** this requirement places no limit on that page's first-load picture
  fetching

### Requirement: Organisation marks are published at the size they are shown

Organisation marks SHALL occupy no more pixels than twice the science-section
box they are shown in. The partnerships strip uses the same published pictures;
it does not impose a tighter cap.

#### Scenario: Visitor is shown an organisation mark on the partnerships page

- **WHEN** an organisation mark is shown in the partner strip
- **THEN** the published picture for that mark fits inside 530 pixels wide and
  410 pixels tall
- **AND** the binding dimension is whichever of those the mark's shape fills
  first
- **AND** a mark already inside that box is not enlarged

#### Scenario: Visitor is shown INTA's mark on the partnerships page

- **WHEN** the Instituto Nacional de Técnica Aeroespacial's mark is shown in the
  partner strip
- **THEN** its published picture is 400 pixels wide or more, so it is sharp at
  the size the strip shows it
- **AND** no such floor applies to the other marks: a tall mark at the
  410-pixel height limit may be narrower than 400 pixels

### Requirement: Partnerships page invites new partners

The partnerships page MUST close with an invitation to begin a partnership,
offering the same booking action as the rest of the site.

#### Scenario: Visitor asks to schedule a call from the partnerships page

- **WHEN** the visitor activates the scheduling action on the partnerships page
- **THEN** the booking dialog opens, behaving exactly as it does elsewhere on
  the site

### Requirement: Partnerships page carries the site navigation and footer

The partnerships page MUST present the same primary navigation and the same
footer as every other page.

#### Scenario: Visitor compares the footer between pages

- **WHEN** the visitor moves between any two pages
- **THEN** the footer presents identical content on both

#### Scenario: Visitor activates the logo on the partnerships page

- **WHEN** the visitor activates the logo on the partnerships page
- **THEN** the home page is presented
