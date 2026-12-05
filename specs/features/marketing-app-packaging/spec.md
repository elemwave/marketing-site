# Marketing App Packaging

What the marketing app publishes: no leftover starter files, and its typefaces served from
the repository's own files, identical in every build.

### Requirement: Leftover starter graphics are not published

The five leftover starter graphics SHALL NOT be present under the
marketing app's published-assets folder and SHALL NOT be returned at
their public addresses.

#### Scenario: The published-assets folder is listed

- **WHEN** the marketing app's published-assets folder is inspected
- **THEN** it does not contain `file.svg`, `globe.svg`, `next.svg`,
  `vercel.svg`, or `window.svg`

#### Scenario: A visitor requests a leftover starter graphic

- **WHEN** a visitor requests `/file.svg`, `/globe.svg`, `/next.svg`,
  `/vercel.svg`, or `/window.svg`
- **THEN** the response is not the leftover starter graphic

### Requirement: The site's typefaces are served from the repository's own files

The site's typefaces, Montserrat and Inter, SHALL be kept in the
repository as one file per family, each with that family's licence text
beside it, and a page SHALL load its typefaces from the site's own
address.
A page MUST NOT load a typeface from an outside font service.

#### Scenario: A developer looks for the typefaces

- **WHEN** a developer inspects `projects/marketing/app/fonts/`
- **THEN** it holds one Montserrat file and one Inter file
- **AND** each family's licence text sits beside its file

#### Scenario: A visitor's browser loads a page

- **WHEN** a visitor's browser loads any page of the site
- **THEN** every typeface it loads comes from the site's own address

### Requirement: Builds of one revision carry identical typeface files

Two builds of one revision, each from a clean state with no cached build
output, SHALL publish byte-identical typeface files.
A build MUST NOT request anything from an outside font service, and
SHALL complete when every outside font service is unreachable.

#### Scenario: The same revision is built twice from a clean state

- **WHEN** the site is built twice from one revision, each time with no
  cached build output
- **THEN** the typeface files in the two published outputs are
  byte-identical, file for file

#### Scenario: A build runs with no outside font service reachable

- **WHEN** the site is built from a clean state while every outside font
  service is unreachable
- **THEN** the build makes no request to one and completes successfully
