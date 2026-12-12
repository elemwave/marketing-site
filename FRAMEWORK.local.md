# FRAMEWORK.local.md

Project-specific instructions, additions, and overrides for this repository.

This file is intentionally local to the project. Aircury AI Framework installs it as a starter file but never overwrites it during updates.

Add repository-specific rules below.

## The backlog lives on the delivery board

The standing list of known defects and improvements
is the **Backlog** column of the delivery board named in
`README.md § AI delivery board`,
not a file in this repository.
A list kept in a file here falls out of date beside the board,
and nobody working from the board reads it.

Read the board before proposing or planning work,
so a known finding is not rediscovered and written up again.
When work turns up something real but out of scope,
file it through the `overboards-add-card` skill
(`.agents/skills/overboards-add-card/SKILL.md`),
which checks whether a card already covers it first.
A card filed another way skips that check and can repeat one already on the board,
so the same work gets specified and built twice.
A card's evidence is dated the day it was filed,
so re-verify it against the current code before acting on it,
and comment any correction on the card as part of the same delivery.
Evidence acted on unchecked leads to changing code that has moved since the card was filed,
and a correction left off the card sends the next reader after the same stale evidence.

## Card commit subjects

Every commit names its card on the delivery board first:
`[EWM-<number>] type(scope): description` —
the card's public key in square brackets, exactly one space,
then an ordinary Conventional Commits subject.
The Overboards pipeline requires that form on every commit
in a card branch's delivery range, and that holds inside submodules too.
Its commit check names any subject without the key before the push,
so the commit has to be rewritten before the card can move on.
A commit with no card that does land cannot be traced to why it was made
or to the review that let it in:
nothing in `git log` leads a reader from the change to a card explaining it.

Only two subjects go without a card.
Each records a fact and changes no behaviour,
and a routine shared across Aircury's projects writes it:

- `docs: record the example revision checked on <date>`,
  the record in `docs/template-adoption.md` of the example project revision
  this project was last compared against,
  however its date and capitals are written;
- `chore(release): open the next release`,
  which the shared `roll-out-staging` skill writes.

A key on either would send a reader
to a card that does not explain the change.

Work of any other kind gets a card on the board before it is committed,
a commit a person makes outside the pipeline included:
when no card covers it, file one first
through the `overboards-add-card` skill.

`docs/development-standards-deviations.md` records the two as a deviation
from the standards, with what reopens it.
A merge commit GitHub writes when it merges a pull request
is not a subject anybody writes: it stays as GitHub writes it.
Subjects already written as `EWM-1 | …` stay as they are:
history is not rewritten to match.
Rewriting published commits changes the id of every commit after them,
so every branch and clone built on them diverges and has to be repaired by hand.

## Source comments are not product state

Source comments on static content are evidence to investigate,
not product requirements by themselves.
When a card exposes uncertainty hidden in a comment,
fix only the behaviour the card owns and leave the uncertain fact visible
unless the card or a person explicitly asks for a new product state.
Hiding or papering over the uncertain fact takes it out of sight of anyone who could confirm it.

For example, a `// ?` beside a name may justify a follow-up card
to confirm that name,
but it does not by itself justify adding a confirmation flag,
generic fallback copy,
or another visitor-visible policy.
That extra state changes product behaviour and must come from the card,
a clarification,
or a separate product decision.

## Shape complexity is not the lint command

`make lint` loads `projects/marketing/eslint.config.mjs`.
It does not load `eslint-plugin-sonarjs`.

`make shape-complexity` loads `projects/marketing/eslint.shape.config.mjs`,
which imports `sonarjs.configs.recommended` and ratchets new findings
against `shape-lint-baseline.json`.
That is the pass the merge gate's `shape` job runs.

A bump of `eslint-plugin-sonarjs`, or of a rule that plugin newly
recommends, is a change to what the shape pass measures.
Run `make shape-complexity` to read the new measurement.
A green `make lint` after that bump does not speak to the shape job.

The two configs are deliberately separate: the ordinary lint pass fails
on any finding, and the shape pass only fails on findings the baseline
does not already record.
Do not treat an `eslint-plugin-*` version bump as a lint-command trigger
until the config that actually imports the plugin has been identified.
The same split applies to any later analyser that is added only to the
shape config.

The safeguard is mechanical: `projects/marketing/shape-plugin-version.json`
records the `eslint-plugin-sonarjs` version the baseline was last measured
with.
`make lint` and `make shape-complexity` both fail when `package-lock.json`
resolves a different version, naming the commands to run.
Run `make shape-complexity`, then `make shape-complexity-update`, which
re-records the version together with the baseline; the record moves in no
other way.

A dependency-maintenance run that ships the plugin bump without the
shape reading leaves the merge gate to discover the new recommended
rule, and the small in-family code fix the card already allows then
arrives as a review finding instead of in the same batch.

## A decision record can hold a dependency at its version

**Before raising a dependency in a maintenance run, read
`docs/dependency-holds.md` and search `specs/decisions/` for its name.**
A record that pins an exact version, or keeps a minor line, holds the
update back whatever the registry offers or a trial bump shows.
The manifest carries no comment saying so, so a pinned exact version
looks like any other until that search is made.
A run that skips the search raises the dependency anyway,
against a decision nobody has reopened.

**Keep `docs/dependency-holds.md` current in the change a dependency run lands.**
A run that lands a dependency change re-measures and re-dates every entry
in that change, removes one whose release condition is met once the
update is taken, and adds one for every dependency it leaves below its
newest stable release for a reason.
A run that lands nothing leaves the record untouched, as does a run whose
scope does not re-measure earlier hold-backs: the recurring card's
rules for both stand, and a date-only change is never published.
A decision record that holds a package back adds its entry there in
the same change, or the next run finds the hold only by searching
names again.

**Link a decision record with a root-anchored path
(`/specs/decisions/<name>.md`), whatever `docs/aircury/capabilities/decision-records.md` shows.**
That framework-managed text still shows the repository-relative form, and
`specs/decisions/README.md` is the rule this repository follows. It applies
to anyone writing or amending a record, a spec or a style-guide line that
links one: a link missing its leading slash resolves from the linking
page's own folder and breaks.

## A check described as discovery still owes a Friction line

`npm audit` in `projects/marketing` and in `infra` has no narrower
invocation, so each run of it logs its own `Friction:` line per the
family's Focussed checks rule, in every stage that runs it — including
a later stage's own re-run for verification.
Calling a check "discovery" rather than a gate, as is said of `npm audit`
and the registry version checks, is about whether the run blocks
delivery; it does not answer whether the tool has a narrower
invocation, so it does not exempt the run from the line.
Without the line, the stage's record shows a project-wide run
with nothing saying that the tool has no narrower form.
That reads as the widened check the family forbids before the merge,
and the tool's cost never reaches the friction record that a person reviews.

## Typecheck and export build are whole-project checks

**Run `make typecheck` and `make app-build` over their documented whole
projects when their inputs change; neither target accepts file-scoped
narrowing.** A focused stage may still run them under the shared
non-narrowable-check exception, and records one `Friction:` line for each
run; `make app-build` must complete before browser checks that consume the
static export.
Skipped, a change that breaks the type check or the export build
is first found by the merge gate, after the card has been reviewed.
Browser checks run before the build finishes test the previous export,
or none, so their result says nothing about the branch.
A run without its `Friction:` line reads as the widened check the family forbids before the merge.

**To try the built export in a browser for steps no spec covers, write a scratch spec under `projects/marketing/e2e/`, run it with the `make e2e` recipe's `docker run` and `npx playwright test <file> --project=chromium`, and delete it afterwards.**
`playwright.config.ts`'s `webServer` starts `npm run start:export` itself, so only `make app-build` has to come first and nothing is served by hand.
It applies to anyone trying a QA script item or a review suspicion that no committed spec reaches.
A page served by hand can differ from the export the suite tests, so what it shows may not reproduce,
and a scratch spec left behind joins every later run as a test nobody specified.

## A narrowed `make lint` names paths from `projects/marketing`

**Give `make lint FILES="..."` paths relative to `projects/marketing`** (`scripts/check-live-publication.mjs`, not `projects/marketing/scripts/check-live-publication.mjs`).
The recipe runs ESLint in the app container at `/app`, which is that folder, so a repository-rooted path, the form `git diff --name-only` prints, fails on a file pattern instead of linting the file.
It catches anyone narrowing the lint to the files a card changed; the `lint:tools` half takes no file argument and always lints `tools/` whole.

## `next dev` writes an `AGENTS.md` into the app

**After running `next dev` (a served dev stack, a screen capture), delete `projects/marketing/AGENTS.md` before committing or handing over, and stage files by path, never `git add -A`.**
Next.js writes it, with a `<!-- BEGIN:nextjs-agent-rules -->` block, whenever it detects an AI coding agent, so every stage that serves the dev stack meets it; `git status` shows it untracked.
Committed, it adds a second, unreviewed agent-instructions file that no card asked for.

## A lockfile change needs both installs refreshed

**After changing a `package-lock.json`, run `make deps` and then
`make deps-workspace` before any check.**
`make deps` refreshes only the Compose `app` volume, while every
`repo-run` check, and anything run in the Node image with the
repository mounted, reads the working tree's `node_modules`, which only
`make deps-workspace` refreshes.
The checks that read it (`typecheck`, `test-app`, `test-infrastructure`
and `audit`) now refuse to run against a stale workspace install and
name `make deps-workspace`; a command you run yourself in the Node image
with the repository mounted has no such guard, so refresh both first.
Without the refresh, that command reads the stale install
and reports on packages the lockfile no longer names.
Without `make deps`, `make lint`, the app half of `make typecheck` and `make app-build`
run in the Compose `app` service against the stale volume with no guard that says so,
so each passes or fails on packages the lockfile no longer names.

## A `tools/**` test file needs the whole-repo mount, not the app service alone

**Run or narrow a `tools/**/*.test.{js,mjs}` file with the `repo-run` mount
`make test-app`/`deps-workspace` use, never `docker compose run app` alone.**
`vitest.config.mjs`'s `include: ["../../tools/**/*.test.{js,mjs}"]` resolves
to zero files under the Compose `app` service's one-level bind mount
(`./projects/marketing:/app`) — tinyglobby mishandles the double-`..`
leading pattern one directory level below the container root, even though
the resolved absolute path is valid and `fast-glob` resolves the same
pattern fine. `docker compose run app` reports "No test files found" for
anything under `tools/` with no error, so the silence is easy to mistake for
an empty suite rather than a mount mismatch.

**A `tools/**` test that needs an npm package loads it with `createRequire`
anchored on `projects/marketing/package.json`, and that workspace declares it.**
`tools/` has no `node_modules`, so a bare `import` from a test there fails to
resolve, and a package only reached through another dependency can vanish with
it.

## A conflicting visual baseline is regenerated, never merged

**When a rebase conflicts on an image under `e2e/*-snapshots/`, take either copy to finish the pick, then regenerate it on the rebased tree with `make e2e-update-visuals` and commit only the images that moved.**
Two cards that change the same page each re-render the whole image, so git cannot merge them.
Either copy kept as it is lacks the other card's change, so the visual test fails on the rebased tree.
Anything else committed alongside the moved images enters the delivery as a change nobody made on purpose,
and a reviewer has to tell it apart from the card's own.
It applies to any card whose baseline commit overlaps one that landed while it waited, and a baseline kept in its own commit is the easiest to replay.

## A behaviour that reacts to a media-query change is proven in a browser

**Prove any behaviour that reacts to a media query changing, such as reduced motion, with a Playwright case that turns the preference on with `page.emulateMedia`, as well as any jsdom case.**
`stubLivePrefersReducedMotion` runs every listener one after another in one `act()`, so it cannot show the order a browser runs them in, which a handler that reads focus or the page after a re-render depends on.
It applies to a new or changed handler of a `prefers-*` query, and a jsdom case that stubs the query alone does not show it works.

## A pixel-size requirement is pinned by a layout-box assertion, not the accessibility scan

**Pin a requirement that states a size in pixels, such as a 24 by 24 target, with a Playwright assertion on the element's bounding box at each width the requirement names.**
axe's `target-size` rule also passes an undersized target whose centre is far enough from its neighbours', so the scan stays green while the hit area shrinks.
It applies to any new or changed minimum target, hit-area or spacing requirement, and a scan that merely stays clean does not show the size holds.

## A browser test's wait for the page to be ready is shown to hold with the CPU slowed

**Show a wait that stands for "the page's scripts have run" to hold with the CPU throttled, using the plant the test exists to catch: with `Emulation.setCPUThrottlingRate` at 8× and 20× in Chromium, every planted visit must still be caught.**
At normal speed an early signal looks right, because the stage it stands for has already finished by the time the check reads it, and the gap opens only on a loaded gate runner.
It applies to a new or changed wait on hydration, mount effects or any other readiness signal, and a pass at normal speed alone does not show it holds.
