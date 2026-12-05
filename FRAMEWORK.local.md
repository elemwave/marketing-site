# FRAMEWORK.local.md

Project-specific instructions, additions, and overrides for this repository.

This file is intentionally local to the project. Aircury AI Framework installs it as a starter file but never overwrites it during updates.

Add repository-specific rules below.

## The backlog lives on the delivery board

The standing list of known defects and improvements
is the **Backlog** column of the delivery board named in
`README.md § AI delivery board`,
not a file in this repository.

Read the board before proposing or planning work,
so a known finding is not rediscovered and written up again.
When work turns up something real but out of scope,
file it through the `overboards-add-card` skill
(`.agents/skills/overboards-add-card/SKILL.md`),
which checks whether a card already covers it first.
A card's evidence is dated the day it was filed,
so re-verify it against the current code before acting on it,
and comment any correction on the card as part of the same delivery.

## Card commit subjects

Every commit names its card on the delivery board first:
`[EWM-<number>] type(scope): description` —
the card's public key in square brackets, exactly one space,
then an ordinary Conventional Commits subject.
A commit with no card cannot be traced to why it was made
or to the review that let it in.
The Overboards pipeline requires that form on every commit
in a card branch's delivery range, and that holds inside submodules too.

Only two subjects go without a card.
Each records a fact and changes no behaviour,
and a routine shared across Aircury's projects writes it:

- `docs: record the example revision checked on <date>`,
  the record in `docs/template-adoption.md` of the example project revision
  this project was last compared against,
  however its date and capitals are written;
- `chore(release): open the next release`,
  which the shared `roll-out-staging` skill writes.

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

## Source comments are not product state

Source comments on static content are evidence to investigate,
not product requirements by themselves.
When a card exposes uncertainty hidden in a comment,
fix only the behaviour the card owns and leave the uncertain fact visible
unless the card or a person explicitly asks for a new product state.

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

**Before raising a dependency in a maintenance run, search
`specs/decisions/` for its name.**
A record that pins an exact version, or keeps a minor line, holds the
update back whatever the registry offers or a trial bump shows.
The manifest carries no comment saying so, so a pinned exact version
looks like any other until that search is made.

**Link a decision record with a root-anchored path
(`/specs/decisions/<name>.md`), whatever `docs/aircury/capabilities/decision-records.md` shows.**
That framework-managed text still shows the repository-relative form, and
`specs/decisions/README.md` is the rule this repository follows. It applies
to anyone writing or amending a record, a spec or a style-guide line that
links one: a link missing its leading slash resolves from the linking
page's own folder and breaks.

## An audit the card calls "discovery" still owes a Friction line

`npm audit` in `projects/marketing` and in `infra` has no narrower
invocation, so each run of it logs its own `Friction:` line per the
family's Focussed checks rule, in every stage that runs it — including
a later stage's own re-run for verification.
The dependency-maintenance card's own description calls `npm audit`
and the registry version checks "discovery tools, not gates"; that
distinction is about whether the run blocks delivery, and does not
answer whether the tool has a narrower invocation, so it does not
exempt the run from the line.

## Typecheck and export build are whole-project checks

**Run `make typecheck` and `make app-build` over their documented whole
projects when their inputs change; neither target accepts file-scoped
narrowing.** A focused stage may still run them under the shared
non-narrowable-check exception, and records one `Friction:` line for each
run; `make app-build` must complete before browser checks that consume the
static export.

**To try the built export in a browser for steps no spec covers, write a scratch spec under `projects/marketing/e2e/`, run it with the `make e2e` recipe's `docker run` and `npx playwright test <file> --project=chromium`, and delete it afterwards.**
`playwright.config.ts`'s `webServer` starts `npm run start:export` itself, so only `make app-build` has to come first and nothing is served by hand.
It applies to anyone trying a QA script item or a review suspicion that no committed spec reaches.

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
It applies to any card whose baseline commit overlaps one that landed while it waited, and a baseline kept in its own commit is the easiest to replay.

## A behaviour that reacts to a media-query change is proven in a browser

**Prove any behaviour that reacts to a media query changing, such as reduced motion, with a Playwright case that turns the preference on with `page.emulateMedia`, as well as any jsdom case.**
`stubLivePrefersReducedMotion` runs every listener one after another in one `act()`, so it cannot show the order a browser runs them in, which a handler that reads focus or the page after a re-render depends on.
It applies to a new or changed handler of a `prefers-*` query, and a jsdom case that stubs the query alone does not show it works.
