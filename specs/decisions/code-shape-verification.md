# Verify code shape with three gates held against recorded baselines

## Context

Every other check in this repository asks whether the code is correct:
lint, type-check, tests, the browser journeys.
None asks whether the code is getting harder to read.
A file growing past the point anyone reads it whole, a block copied rather
than shared, and a function whose branches no longer fit in a head all pass
a correct test suite, and none of them shows in a diff.

Turning a new measure on over code that already exists finds what is already
there. A gate that failed on all of it would stop every contributor until
somebody rewrote code nobody asked them to touch, or it would push them to
suppress each finding inline in product code.

The development standards ask that each shape gate be a stock rule of the
language's linter at a limit written in its configuration, that findings
already in the code be held in the tool's own baseline or suppression file
under a dated plan to clear it, and that the gates reach all the code in the
repository. ESLint's bulk suppressions let one lint pass both fail on any new
finding and hold the findings already there.

## Decision

- **Three code-shape gates.**
  File length and complexity are rules of each lint area's own ESLint
  configuration, run by `make lint`; duplication is
  `make shape-duplication`, which runs `scripts/check-duplication-budgets.sh`
  (`Makefile`). Lint and Duplication are stages of the gate's cheap tier
  ([Run the verification gate in tiers from one stage declaration, and hold CI to it](/specs/decisions/verification-gate-tiers-and-ci-parity.md)).
- **Length and complexity are held in the ordinary lint of all four lint
  areas, at limits written in configuration.**
  The app (`projects/marketing/eslint.config.mjs`), `tools/`
  (`tools/eslint.config.mjs`), `infra/` (`infra/eslint.config.mjs`) and the
  root `scripts/` (`scripts/eslint.config.mjs`) each set
  `"max-lines": ["error", { max: 800 }]`, which counts every line of a file,
  and `"sonarjs/cognitive-complexity": ["error", 15]`, from the pinned
  `eslint-plugin-sonarjs`, over every JavaScript and TypeScript file the area
  reads. Tests, browser specs and their helpers and fixtures are not held to
  the length limit; they are held to the complexity limit.
  Because both rules are ordinary lint rules, `make lint FILES="…"` checks
  them over the app files it names, and each file is judged by itself.
- **The app also holds the rest of the complexity rule set.**
  Every rule `eslint-plugin-sonarjs` recommends runs in the app's ordinary
  lint over its TypeScript and module files, `scripts/` included, except the
  two planted runner-refusal fixtures under `test/runner-refusals/`, which
  the unit run must refuse and which the ordinary rules still read. The
  configuration exports that rule set by name (`shapeRules`). This reverses
  the earlier decision that complexity is a second ESLint pass kept apart
  from the ordinary lint (decided on EWM-227: the second pass existed only
  because the ordinary lint allowed no finding at all, which bulk
  suppressions remove). With one pass, a change to the pinned plugin shows in
  the same lint as new findings or as held findings that no longer occur.
- **Findings already in the code are held in ESLint's own list of accepted
  findings, one per area.**
  `projects/marketing/eslint-suppressions.json`,
  `tools/eslint-suppressions.json`, `infra/eslint-suppressions.json` and
  `scripts/eslint-suppressions.json` hold, per file and rule, the count of
  findings of the length rule, the complexity rule and, in the app, the rest
  of the complexity rule set. Every lint invocation names its list with
  `--suppressions-location`, so a missing list fails rather than reading as
  empty, and a malformed one fails too. A finding the list does not hold, or
  a count above the held one, fails the lint. No finding of these rules is
  suppressed inline.
- **A held finding that no longer occurs fails a whole-area lint.**
  ESLint reports suppressions left that do not occur anymore, and exits 2,
  for any file the run reads; `make lint` then names
  `make lint-suppressions`. An entry for a file the run no longer reads
  (deleted, renamed or newly ignored) is not reported, and stays until the
  next re-recording prunes it. A narrowed run judges only the files it names.
- **Only `make lint-suppressions` writes the lists.**
  For each area it runs ESLint's own `--suppress-rule`, naming the rules the
  list may hold (the app's read from `shapeRules`, with `max-lines`), then
  `--prune-suppressions`, over the whole area; it never takes `FILES`. The
  gate and CI never run it, and a re-recording is reviewed in its diff and
  committed. ESLint writes the lists without a final newline, so the
  formatter leaves them alone (`.prettierignore`).
- **Duplication is held as a proportion per area.**
  The pinned jscpd finds the clones, and `scripts/lib/duplication-report.mjs`
  charges each to one of four areas: `infra/test`, `infra`,
  `projects/marketing` and `projects/marketing/test`.
  Each area's duplicated lines, as a percentage of its own lines at two
  decimal places, fail when they exceed that area's `thresholdPercentage` in
  `duplication-budgets.json`.
  Test code is budgeted apart from the code it tests: tests repeat
  arrangements on purpose, and holding them to the source figure would push
  them toward shared fixtures that are harder to read.
  A proportion, not a count, so adding code does not fail the gate; only
  copying does. `make shape-duplication-report` is safe on a failing tree,
  and `make shape-duplication-update` re-records the budgets.

## What the lists hold, and the plan to clear them

When the lists were first recorded (EWM-227, 6 December 2026):

- `projects/marketing/eslint-suppressions.json`: 23 findings in 22 files, all
  of the complexity rule set's other rules, none of length or complexity.
  `sonarjs/prefer-read-only-props` 15, `sonarjs/prefer-regexp-exec` 3,
  `sonarjs/different-types-comparison` 2 (rules that read type information,
  which the ordinary lint gives them), `sonarjs/no-skipped-tests` 2 in
  `e2e/certifications-buttons.spec.ts` and `sonarjs/no-empty-collection` 1 in
  `e2e/accessibility.spec.ts`.
- `infra/eslint-suppressions.json`: one `sonarjs/cognitive-complexity`
  finding, in `declared-security-headers.ts`.
- `tools/eslint-suppressions.json` and `scripts/eslint-suppressions.json`:
  empty.

The plan is to clear every held finding by **31 March 2027**: each is fixed
in the code it is in, by a change that also re-records the list with
`make lint-suppressions`, so the list only shrinks. The date and the plan
stand for any finding a later rule or plugin version adds, and when every
list is empty they still stand, so a list that grows again has a date to
meet.

## Consequences

- A contributor is stopped only for what their change makes worse: a file
  over 800 lines, a function over 15, a finding that appears or rises in a
  file, a copy that moves an area past its budget.
- A finding is never suppressed inline; one accepted deliberately is
  recorded with `make lint-suppressions` in the same commit, where a reviewer
  sees it.
- A held finding that has gone fails a whole lint until the list is
  re-recorded, so an improvement is kept rather than left as room for the
  next regression; an entry for a deleted or renamed file lingers until the
  next re-recording.
- Reading the lists and the budgets shows the current debt.
- Bumping `eslint-plugin-sonarjs` changes what the lint measures; it shows in
  `make lint` as new findings or held findings that no longer occur, and is
  re-recorded with `make lint-suppressions` in the same change
  (`FRAMEWORK.local.md` § The complexity rule set is part of the lint).
- Shell scripts are measured for neither length nor complexity, and
  duplication is measured in the app and `infra/` only; both are recorded,
  with what reopens them, in `docs/development-standards-deviations.md`.
  The duplication check refuses a clone it cannot charge to an area rather
  than drop it. A wider duplication set is reopened when a clone of concern
  turns up outside the measured directories, or a new top-level directory is
  added.
