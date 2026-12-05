# Serve the site's typefaces from the repository

## Context

The site sets its headings in Montserrat and its body text in Inter. Every
build downloaded both families from an outside font service, Google Fonts,
and published whatever files the service sent that time. Two builds of one
revision could therefore carry different typeface files: on one of them a
browser case measuring the home page hero failed on every retry, while a fresh
build of the same revision passed it. A build from a clean state also failed
outright when the service could not be reached. The browser suite's verdict
and the visual baselines depended on the font service on the day, not on the
code.

## Decision

- **One variable Latin file per family, kept in the repository.**
  `projects/marketing/app/fonts/` holds `montserrat-latin-wght-normal.woff2`
  and `inter-latin-wght-normal.woff2`, taken unaltered from the Fontsource
  variable packages, with each family's licence text beside its file
  (`Montserrat-OFL.txt`, `Inter-OFL.txt`, the SIL Open Font License 1.1 shipped
  with the files). The [style guide](/specs/ui/style-guide.md) records the
  package and version each file came from. One variable file covers every weight the
  site uses, and every character on the site's pages lies in the Latin range.
- **Loaded through `next/font/local` under two CSS variables.**
  `projects/marketing/app/layout.tsx` declares the weight ranges the site uses
  (Montserrat 400 to 700, Inter 300 to 600) and sets `--font-montserrat` and
  `--font-inter`, the two variables the site's styles read their typefaces
  from.
  The framework copies each file into the export with a content hash, and a
  browser loads it from the site's own address.
- **No package dependency, and nothing fetched at install or build time.**
  The Fontsource packages were fetched once to take the files and are not in
  any manifest; depending on them would add a fetch at install time and two
  packages to audit.

## Consequences

- Two builds of one revision publish byte-identical typeface files, and a
  build needs no outside font service.
- A build whose layout names a typeface file that is missing fails and names
  the file, rather than publishing without it.
- Updating a typeface means replacing its file and licence text by hand, and
  the style guide's recorded package version with them. This is reopened when
  a defect or licence notice is published for a held typeface file.
- Only the Latin range is held, so a character outside it falls back to the
  next typeface in the stack. This is reopened when the site's copy needs a
  character outside the Latin range.
- The two licence texts are one licence apart from their copyright lines, so
  the duplication gate leaves `app/fonts` out of its measure, as it does other
  verbatim third-party files.
- When the files change the rendering, the visual baselines are re-recorded
  through the pinned image, as
  [the visual regression record](/specs/decisions/visual-regression-baselines-in-the-browser-gate.md)
  requires, and the home page hero's recorded heights are re-measured in the
  same delivery.
