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

## Decision

- **Three code-shape gates, run by `make shape`.**
  `make shape-size` runs `scripts/check-file-size-budgets.sh`,
  `make shape-duplication` runs `scripts/check-duplication-budgets.sh`, and
  `make shape-complexity` runs `npm run shape`
  (`projects/marketing/scripts/check-shape-lint.mjs`) in the app's container
  (`Makefile`).
  Each also has a `-report` target, safe on a failing tree, and an `-update`
  target that re-records its baseline.
  They run in the gate's cheap tier
  ([Run the verification gate in tiers from one stage declaration, and hold CI to it](/specs/decisions/verification-gate-tiers-and-ci-parity.md)).
- **Each gate holds the tree against a record it keeps beside the code, and
  fails on what that record does not already hold.**
  What a record holds passes; only something new fails.
  The file-size and complexity gates also refuse a record that overstates the
  tree, so that it cannot keep headroom for a regression:
  a listed file that is back under the ceiling (unless its entry is marked
  `exempt=`) or gone, and a recorded finding that has fallen or vanished,
  each fail the check until the record is corrected.
  `--apply-drift` (`make shape-apply-drift`) makes that correction locally;
  the gate in CI never does.
- **File size is held against a line ceiling.**
  A measured file longer than `CEILING` (800 lines,
  `scripts/check-file-size-budgets.sh`) fails unless `file-size-budgets.txt`
  names it.
  That list records membership only, not sizes, and an `exempt=<reason>`
  entry marks a deliberate size rather than debt.
  The gate measures `*.ts`, `*.tsx` and `*.mjs` files under the directories
  its `MEASURED_DIRS` names — `projects/marketing/app`,
  `projects/marketing/components`, `projects/marketing/lib`,
  `projects/marketing/scripts` and `infra` — and skips test, spec and
  declaration files and `node_modules`.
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
  copying does.
- **Complexity is a second ESLint pass, held against recorded counts.**
  `projects/marketing/eslint.shape.config.mjs` runs the recommended rules of
  `eslint-plugin-sonarjs`, at the version `projects/marketing/shape-plugin-version.json`
  pins, over the app's TypeScript and module files, its `scripts/` included.
  Findings are counted per file per rule and compared with
  `projects/marketing/shape-lint-baseline.json`.
  The pass is kept apart from `projects/marketing/eslint.config.mjs`, the lint
  that allows no finding at all, and leaves to it the bundled rules it already
  enforces.

## Consequences

- A contributor is stopped only for what their change makes worse: a new
  oversized file, a copy that moves an area past its budget, a finding that
  appears or rises in a file.
- Deliberate complexity, size or duplication is recorded with `-update` in the
  same commit, where a reviewer sees it; a finding is not suppressed inline.
- A record that grows stale fails until it is corrected, so an improvement is
  kept rather than left as room for the next regression.
- Reading a record shows the current debt: the oversized files, each area's
  budget, the findings still recorded per file.
- Bumping `eslint-plugin-sonarjs` changes what the complexity pass measures.
  Both lint passes fail until `shape-plugin-version.json` and the baseline are
  re-recorded together
  (`FRAMEWORK.local.md` § Shape complexity is not the lint command).
- A file outside the measured directories, or a new top-level directory with
  no duplication area, is not held by these gates until one is added.
  The duplication check refuses a clone it cannot charge to an area rather
  than drop it.
  A wider measured set is reopened when a file or finding of concern turns up
  outside the measured directories, or a new top-level directory is added.
