# Development standards assessment

Assessed on 2026-12-06 against the standards published at
https://curipedia.aircury.net/development-standards

- **Standards revision:** no revision could be read: `aircury/curipedia-docs` is not readable without credentials. The standards were fetched on 2026-12-05 at 16:09:30 UTC.
  They had grown from 3,250 to 3,321 lines when they were fetched again at 19:43 UTC. Only the E2E testing section and the Security section's secret and static-analysis rules were read against that copy; every other judgement below is of the 16:09 text and was not compared with the later copy (see Unresolved).
  They were fetched a third time on 2026-12-06 at 01:51 UTC: 3,322 lines. Only the Static analysis section's ShellCheck rules were read against that copy.
  They were fetched a fourth time on 2026-12-06 at 03:18 UTC, when the records were brought to the project revision below: 3,322 lines, the length of the third. The Static analysis section's rules at every level and from `L2` upwards, the TypeScript projects rules and the Deployment section's rules at every level and from `Y2` upwards were read against that copy.
- **Project revision:** `6b41113693408385cc08bfb525684a42d554f69a` on `staging`.
  The four records this run writes are assessed as it leaves them: this document, the `README.md` section, [the deviations record](development-standards-deviations.md) and [the convergence plan](overboards-convergence-plan.md).

Work that reached `staging` after that revision is not reflected: it is assessed by the next report.

Project type: static public site

Overboards: the project has converged. Its delivery board is worked by Overboards in the standard configuration, which [`README.md` § AI delivery board](../README.md#ai-delivery-board) documents and [§ Registration](../README.md#registration) records, so the requirement is met.

## Position

| Dimension | Code | Agreed | Observed | Outcome |
| :--- | :--- | :--- | :--- | :--- |
| Code review | R | R3 | R3 | Meets |
| Documentation and specifications | D | D2 | D1 | Short |
| API contracts and interoperability | I | — | — | Not applicable |
| Test coverage | C | C2 | C2 | Meets |
| E2E testing | E | E2 | E2 | Meets |
| Static analysis | L | L2 | L2 in part | Short |
| Deployment | Y | Y2 | Y2 in part | Short |
| Backups and recovery | B | — | — | Not applicable |
| Security | S | S2 | Below S1: no static security analyser | Short |
| Observability | O | O1 | Not established | Unresolved |
| Performance | P | P2 | P2 | Meets |
| Uptime commitment | U | U1 | U1 | Meets |
| Support SLA | T | T1 | T1 | Meets |
| Accessibility and browser support | A | A2 | A2 in part | Short |

`U1` and `T1` sit below the static public site minimum (`U2`, `T2`).
Each is a deviation, recorded with its reason and what reopens it in [the deviations record](development-standards-deviations.md).
Every other agreed level is at or above that type's minimum.

`E` meets `E2`: CI runs the browser tests (`make e2e` in `.github/workflows/ci.yml`), and a failed test keeps its trace (`trace: "retain-on-failure"` in `projects/marketing/playwright.config.ts`).
`projects/marketing/e2e/page-routes.spec.ts` also fails a page's route test on a script error in any engine (EWM-206), which no clause up to `E2` asks for: the nearest rule, "failures are visible", sits at `A3`.

`C` meets `C2`: the coverage tools' own settings enforce it (`projects/marketing/vitest.config.mjs`, `infra/jest.config.js`; EWM-231).
`config/coverage-thresholds.json` holds the product code's aggregate thresholds with the measurement and its date, and each tool's per-file minimum fails the run naming every measured file with no covered line.
Each file left out of the measurement is named in the tool's exclusions with its reason, marked `exempt:` or `owed:`. `make test-app` and `make test-infrastructure` (the whole run) re-measure it.

`R` meets `R3`.
[Bind every account to `main`'s protection, with no review bypass](/specs/decisions/main-protection-binds-every-account.md), landed by EWM-234 on 5 Dec 2026, decides that `main`'s protection binds every account, the repository administrators and the account the pipeline merges with included, and that no user, team or app may skip the required review.
The protection itself was read on 30 Nov 2026 (recorded on card EWM-201): `main` requires the `CI` check and one code-owner approval, dismisses stale approvals, and blocks force pushes and deletions.
The host's settings are applied by a repository administrator, as merge actions of the release pull request; this report did not read them again.
The release path checks no approval, a decided deviation in [the deviations record](development-standards-deviations.md): it relies on `main`'s protection refusing an unapproved merge.
`staging`, where cards merge, requires no review and no `CI` check: a repository ruleset lets only administrators create, update, force-push to or delete it, and the pipeline lands work there as an administrator ([Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md), landed by EWM-20).
So `staging` is unprotected by review: nothing the host enforces reviews or checks work before it lands there. The ruleset is a repository setting that the record states; this report did not read it from the host. That is a proposed deviation in [the deviations record](development-standards-deviations.md).
`.github/CODEOWNERS` holds a single catch-all rule.

## Gaps

### D — documentation and specifications

- Agreed: D2. Observed: D1.
- Evidence: `README.md` covers requirements, first-time setup, the day-to-day commands, verification, the architecture, deployment and how to contribute.
  Specifications live under `specs/features/<feature>/spec.md` and decision records under `specs/decisions/`; list those directories for what they hold.
  `AGENTS.md` is present, and `FRAMEWORK.local.md` holds the project's own rules.
- Short on these `D2` clauses:
  - no CI check that the relative links in `README.md`, `docs/` and `specs/` resolve, with citations written as links;
  - no size budget on the agent guidance checked in CI;
  - no glossary of the product's terms at the repository root.
  These three are proposed deviations, awaiting Jose Diaz's confirmation (see Unresolved).
- Also short, in guidance the project cannot edit: the framework-managed rules (`FRAMEWORK.md` and the framework-managed section of `AGENTS.md`) do not each state the failure they prevent, and the notes under `docs/aircury/capabilities/` do not open by saying when to read them.
  The project's own guidance, `AGENTS.md` outside that section and `FRAMEWORK.local.md`, states each rule's failure since EWM-238. The rest is a change in the framework's own release, which the project takes through a framework update: EWM-255 carries it (see Unresolved).
- The at-every-level rules this dimension holds are under Repository-level requirements.

### L — static analysis

- Agreed: L2. Observed: the no-errors gate is held and so are the `L2` rules for suppressions, promises and unused packages; the format check and the shape gates' own rules are not.
- Evidence: ESLint (`projects/marketing/eslint.config.mjs`, `infra/eslint.config.mjs`, `tools/eslint.config.mjs`, `scripts/eslint.config.mjs`) and `tsc` with `strict` fail the CI `Lint` and `Type-check` jobs on any error: `make lint` reads the app, `tools/`, `infra/` and the root `scripts/` (EWM-228).
  The app's and the infrastructure's lint also fail on any warning (`eslint --max-warnings 0`), and the app's compiler runs `strict` with the further flags `projects/marketing/tsconfig.json` sets (EWM-211).
  In the app and the infrastructure the lint reads the project's type information and rejects a promise nobody awaits or handles and an async function passed where a callback returning nothing is expected (`@typescript-eslint/no-floating-promises`, `@typescript-eslint/no-misused-promises`).
  Every linted area requires an inline suppression to give its reason in the comment (`@eslint-community/eslint-comments/require-description`, which leaves a comment that closes a suppression or declares a global alone) and fails on a suppression that suppresses nothing (`reportUnusedDisableDirectives: "error"`); each `eslint-disable-next-line` comment in the product code names one rule with its reason beside it.
  `make lint` also runs knip's dependency checks over `projects/marketing/package.json` and `infra/package.json`, so a declared package nothing references, or an undeclared import, fails the CI `Lint` job. The packages knip cannot see referenced are excused in that workspace's own `knip.jsonc`, each with its reason, and an excuse matching nothing fails too (EWM-230).
  Three shape gates run in `make ci` (file size, duplication and complexity), against `file-size-budgets.txt`, `duplication-budgets.json` and `projects/marketing/shape-lint-baseline.json`.
  ShellCheck reads every tracked shell script and actionlint every workflow, with ShellCheck on their inline scripts, as stages of the cheap tier and steps of CI's `Lint` job (`make lint-shell`, `make lint-workflows`; EWM-204). Neither reads a configuration file from the tree, and each deliberate ShellCheck exception in a tracked script is one directive naming one rule with its reason beside it. The standards say ShellCheck cannot report a suppression that suppresses nothing, so the check is not asked to.
- Short on: no format check (EWM-229).
- The shape gates' own rules are under Repository-level requirements (EWM-227).

### Y — deployment

- Agreed: Y2. Observed: the `Y2` release path is in place; two `Y2` obligations are not met.
- Evidence: `.github/workflows/ci.yml` job `dispatch-deploy` dispatches `.github/workflows/deploy.yml` for the verified revision once `CI` passes. Deploy publishes the export that CI checked (`specs/decisions/publish-the-checked-export.md`).
  It stamps `version.json`, and its step "Observe the live environment" (`projects/marketing/scripts/check-live-publication.mjs`) reads it back from the live site.
  Both environments are declared in `infra/index.ts`, and `README.md` § Deployment and `infra/README.md` document the procedure.
  The live check also holds the home page, the revision marker, the nested page and the not-found page to the transport, sniffing, framing and referrer values `config/security-headers.json` declares, and fails when one of the home page's own scripts or styles is not answered 200 with its type or a script error is raised while it loads (EWM-246, `projects/marketing/scripts/evaluate-live-publication.mjs`).
  A page left open across a release keeps working: no publication step removes an earlier release's fingerprinted files (`Upload fingerprinted assets` in `deploy.yml` syncs `_next/static` with no `--delete`), and the framework's own comparison of the build id in a fetched page payload with the open page's loads the new release in full. EWM-246 chose this over setting `deploymentId`, which its specification found would not bring back a removed file; that reading of the framework is the card's, and this report did not exercise it.
  Every publication run is named by its reason, the revision and the environment, and a publication started by hand without a reason stops at the job's first step; CI gives the merged change's title as the reason (EWM-246). The infrastructure tool's own log, which a run keeps, holds its stack events and the reason a deployment failed: the merit assessment adopted for EWM-246 under `Skip clarifications` judged that to meet the standards' clause on what a failed release leaves in its run, and no step writes those events again. This report did not read a failed run's log.
- Short on:
  - a newer staging publication cancels the one in progress, as `specs/decisions/production-on-s3-and-cloudfront.md` decides; this is a proposed deviation in [the deviations record](development-standards-deviations.md);
  - the live check judges the content policy on the home page only, so a policy missing or refused on another page is not seen (EWM-214).

### S — security

- Agreed: S2. Observed: below S1. CI runs no static security analyser, which S1 requires (EWM-250). The secret rule rests on the host's push protection, which the README states and this report did not read from the host.
- Evidence: `make audit` runs `tools/audit-gate` for both ecosystems, in the CI `Audit` job, with exceptions as versioned data in `config/audit-allowlist.json`. The gate fails on a malformed, expired or unused exception and on an expiry later than a month after the day it runs (EWM-248). An entry records no start date, a decided deviation in [the deviations record](development-standards-deviations.md).
  `config/security-headers.json` holds the content policy and the transport, sniffing, framing and referrer headers, which the CDN stack in `infra/index.ts` reads (EWM-246), and the policy carries `frame-ancestors 'none'`. The policy is enforcing, and its `script-src` admits each inline script by hash (`tools/inline-script-hashes`), never `'unsafe-inline'`.
  `projects/marketing/e2e/security-headers.spec.ts` drives the built site under that policy.
  `style-src` keeps `'unsafe-inline'`, which the standards allow as a documented exception where the asset class cannot execute: CSS cannot.
  `tools/audit-gate` fails as could not run when npm gives no complete audit report, and says so when the advisory service could not be reached (EWM-202). It does not retry an outage or record it as incomplete: a proposed deviation in [the deviations record](development-standards-deviations.md).
  Daily dependency updates come from the board's recurring card EWM-1; the repository cannot show Overboards' own configuration of it.
  The repository is public, and `README.md` § The repository is public says that GitHub's secret scanning and push protection are on for it and names the credential kinds the host does not recognise. The standards accept that refusal in place of a CI scan in a public repository, and CI runs no scanner (EWM-199). That the setting is on is a hosting setting, stated in the README and not read from the host.
- To close: a maintained static security analyser in CI over every tracked source file, tests included (EWM-250).

### A — accessibility and browser support

- Agreed: A2. Observed: the declared list, the scan and the Tab walk are in place; the light-only look is a decided deviation that states what reopens it.
- Evidence: `browserslist` in `projects/marketing/package.json` and [`docs/browser-support.md`](browser-support.md) declare the supported browsers and record where the list is wider than the tested set.
  `projects/marketing/playwright.config.ts` runs `chromium`, `firefox`, `webkit` and `mobile-chromium`.
  `projects/marketing/e2e/accessibility.spec.ts` scans a named page list with axe's default rules at the desktop width and at a 375 by 812 phone width, with WCAG 2.2's minimum target size enabled by name, and fails a page that scrolls sideways at phone width (`specs/decisions/automated-accessibility-inspection.md`).
  It also walks every Tab stop of each covered page at the desktop width and fails a stop that looks the same focused and unfocused (EWM-243). The covered pages are a named list in that file, held to the routes by a note beside `NAV_ITEMS` and `LEGAL_PAGES` in `projects/marketing/lib/site-content.ts` rather than by a test. The home page's carousel dots hold the 24 px target, with no scan exception left (EWM-225).
- Short on: light and dark modes. The light-only look is recorded as a decided deviation, reopened when the Elemwave brand adopts a dark look.

## Not applicable

- `I` — the site exposes no HTTP API.
  `projects/marketing/next.config.ts` sets `output: "export"`, and `projects/marketing/app/` holds pages, `robots.ts`, `sitemap.ts` and `not-found.tsx`, with no route handler or server action.
  The distribution allows only `GET`, `HEAD` and `OPTIONS` against a private bucket (`infra/index.ts`).
  Booking and demo requests are handed to third parties (`specs/decisions/calendly-popup-modal-booking-dialog.md`, `specs/decisions/hosted-demo-request-form.md`).
- Web crawlers — the rules bind an environment not meant to be indexed, and this site's production is meant to be: `README.md` § Deployment and `specs/features/search-visibility/spec.md` say it is explicitly indexed.
  Staging is kept out of search by other means: `infra/functions/viewer-request.js` answers every path without the shared credentials with 401, `robots.txt` and `sitemap.xml` included, and every response carries `X-Robots-Tag: noindex, nofollow` (`infra/index.ts`, asserted in `infra/test/site-stack.test.ts`).
  Jose Diaz decided on 5 Dec 2026 that no robots policy or sitemap rule is added there (EWM-242, Won't do); if the staging credentials are ever removed, that change should carry this decision with it.
- `B` — the project retains no data of its own.
  The site bucket is destroyed with its stack and republished from the repository on every deployment, which keeps only earlier releases' fingerprinted files (`infra/index.ts`, `infra/README.md`, EWM-246), so it is no data store for the deletion-protection rule; production's stacks are protected from deletion by a capability `siteEnvironment` declares (EWM-247). Scheduling data is held by Calendly.

## Unresolved

- `O` — what production records exist is not established.
  The repository declares no access logging on the distribution (`infra/index.ts`). Only the cloud account can show whether logging is enabled outside the CDK app, its retention, and what metrics CloudFront records.
  Owed by Jose Diaz, from the cloud account. It blocks the `O` outcome.
  The log groups the CDK custom resources create are not declared with a retention, a decided deviation in [the deviations record](development-standards-deviations.md) (EWM-247).
- The framework-managed guidance: its rules do not state the failure they prevent and its capability notes do not say when to read them. That is a change in the Aircury AI Framework's own release, which the project takes through a framework update, and EWM-255 carries it. The list of what it owes is attached to EWM-238.
  Owed by the framework's maintainers, with EWM-255 waiting for their release; who asks them, and whether to wait for it or carry a project-owned note meanwhile, is a decision for Jose Diaz. It keeps `D` Short.
- Proposed, awaiting Jose Diaz's confirmation, all in [the deviations record](development-standards-deviations.md):
  - the three `D2` deviations;
  - seven more deviations, each with the reason its decision record or card gives: staging publications cancelling a superseded run, one deployment role for both environments, no check or review required on `staging`, images pinned to a major, no lockfile linter, an outage failing the audit rather than being retried and recorded as incomplete, and `CLAUDE.md` pointing to `AGENTS.md` rather than importing it;
  - the conditions proposed to reopen the `U1` and `T1` deviations and the decided entry for audit exceptions without a start date.

  Until he confirms them, `D` stays Short and each of these stays a proposed deviation.
- Not compared: the standards grew by 72 lines after this report's 16:09 UTC fetch, and only the E2E testing section, the Security section's secret and static-analysis rules, the Static analysis section's rules at every level and from `L2` upwards, the TypeScript projects rules and the Deployment section's rules at every level and from `Y2` upwards were read against the later copies. Owed by Jose Diaz: whether to run the next report now. It blocks reading any row below as judged against the 19:43 UTC or the 2026-12-06 copies; the rows outside those sections stand as judged against the 16:09 text.
- Not assessed, because the evidence sits outside the repository:
  - that every `CODEOWNERS` handle resolves;
  - GitHub's full-SHA pin policy for actions;
  - that GitHub's secret scanning and push protection are on, which the README states;
  - the content of release pull requests;
  - the waits and same-day fixes of the daily dependency card, and that majors go in only through a deliberate change and minors and patches auto-merge only behind a green `CI` on `staging`;
  - that no commit spans two findings, which needs the board's mapping of cards to commits;
  - how the improvement audit on the board ranks its findings.
  Owed by Jose Diaz, from the hosting service and the board.
  It blocks those rows: each stays `Not assessed` in the table below until he supplies the reading.

## Repository-level requirements

102 of the 190 repository-checkable requirements are met, and 37 do not apply to a static public site.
The table lists the other 51: those not met, those that could not be assessed, and those recorded as deviations, proposed or decided.

| Section | Requirement | Outcome | Evidence | Card |
| :--- | :--- | :--- | :--- | :--- |
| Developing with Overboards | Audit ranks by value, drops delivered items, notes discarded and deferred items with reasons; each finding records how work proceeds | Not assessed | The board's content is not in the repository | — |
| Developing with Overboards | One finding at a time; no commit spans two | Not assessed | Needs mapping commits to cards on the board. Sampled subjects carry one card each | — |
| How these standards are met | Stock tools first: no home-built reader, ratchet or staleness check | Not met | `projects/marketing/scripts/check-shape-lint.mjs` + `shape-baseline.mjs` + `shape-lint-baseline.json` (ESLint's own bulk suppressions exist). `scripts/check-file-size-budgets.sh` (instead of `max-lines`). `projects/marketing/scripts/shape-plugin-pin.mjs` | EWM-227 |
| Commitment levels per project | Decision not to meet a specific requirement recorded in the deviations doc | Not met | The three `D2` clauses and the seven choices that decision records or cards make not to meet a requirement are recorded as proposed deviations. Each entry states what reopens it; none is confirmed until Jose Diaz decides the proposed ones. | — |
| `.editorconfig` | `.editorconfig` at root | Not met | Absent | EWM-212 |
| `.editorconfig` | Pinned checker in CI, with baseline, documented disabled rules and generated trees excluded | Not met | No checker | EWM-212 |
| Git and code review | Conventional commits, card reference at the front, English | Deviation (decided) | `FRAMEWORK.local.md` § Card commit subjects requires the card's key on every commit save two record-keeping subjects, which the entry in [the deviations record](development-standards-deviations.md) records with its reason (EWM-236). Subjects written before the rule were left as they are (EWM-236's scope); `git log --no-merges --format=%s` filtered for subjects not starting with `[KEY-n] ` lists them. | Deviation entry |
| Git and code review | Release PR (staging → main) carries CI, approvals, release notes and release actions | Not assessed | The release PR body is written on GitHub by the merge stage; not in the repository | — |
| Git and code review | Approvals recorded through review; release path checks them where it can read them | Deviation (decided) | Approvals are required on `main`. `deploy.yml` and `verify-publishable-revision.sh` read check runs, not reviews, and EWM-234 decided to leave them so: [the decision record](/specs/decisions/main-protection-binds-every-account.md) relies on `main`'s protection refusing an unapproved merge. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Git and code review | Every `CODEOWNERS` handle verified to resolve | Not assessed | Needs GitHub | — |
| Documentation and specifications | Tool entry file loads `AGENTS.md` (symlink or import), not a copy | Deviation (proposed) | `CLAUDE.md` is no symlink and does not import `AGENTS.md`. Its framework-managed section repeats the one in `AGENTS.md` word for word, including the rule to read and apply `FRAMEWORK.md`. Only its project-owned section is a pointer, sending the reader to `AGENTS.md` and `FRAMEWORK.local.md`. There is no `GEMINI.md`. The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Code shape | File length by a stock linter rule at a configured limit; tests exempt | Not met | `scripts/check-file-size-budgets.sh` (own script, `MEASURED_DIRS`), not `max-lines`. Tests exempt | EWM-227 |
| Code shape | Function complexity by a stock rule at a limit written in configuration; tests measured | Not met | `sonarjs/cognitive-complexity` comes from `sonarjs.configs.recommended` at the plugin default; `eslint.shape.config.mjs` writes no limit. Tests are measured | EWM-227 |
| Code shape | Existing findings held in the tool's own baseline or suppression file; count only falls | Not met | Own `shape-lint-baseline.json` with `check-shape-lint.mjs`, not ESLint bulk suppressions (the never-rises part holds) | EWM-227 |
| Code shape | Gates (and linters, formatters) reach all code: infra, tests, gate scripts | Not met | The complexity pass runs in `projects/marketing` only. The file-size gate leaves out `tools/` and root `scripts/`. Duplication scans `projects/marketing` and `infra` only. The lint reads `infra/` and the root `scripts/` as well as the app and `tools/` (EWM-228). No formatter exists. | EWM-227, EWM-229 |
| Code shape | Introducing a shape gate requires no application-code change | Not assessed | Historical; no gate introduction to examine | — |
| Code shape | File-length and complexity rules run over a change's files | Not met | `make shape-size` and `make shape-complexity` have no narrowed form (`README.md` § Focused checks) | EWM-227 |
| TypeScript projects | Linter rejects explicit `any`, non-null `!`, and type imports without `type` | Deviation (decided) | The app's and the infrastructure's lint reject an explicit `any` and a type import without `type` everywhere they read, and a non-null `!` in `app/`, `components/` and `lib/` and in `infra/` outside `infra/test/`, test files excepted, as Jose Diaz decided on 30 Nov 2026 for the app (`projects/marketing/eslint.config.mjs`, `infra/eslint.config.mjs`, EWM-228). The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| TypeScript projects | Format check | Not met | No Prettier, Biome or equivalent in either manifest or the gate | EWM-229 |
| Baselines and recorded figures | Baseline accepted only with a documented plan to zero and a target date | Not met | `projects/marketing/shape-lint-baseline.json`: no plan or date anywhere | EWM-227 |
| Testing | Run fails on assertion-free, to-do or focused tests, undeclared skips, or no tests collected | Deviation (decided) | `projects/marketing/vitest.config.mjs` refuses a focused and an assertion-free test (`allowOnly`, `expect.requireAssertions`), `infra/jest.config.js` an assertion-free one, and Playwright's `forbidOnly` applies under `make e2e` (EWM-232). Failing on a to-do test, a skip with no reason, a focused infrastructure test and a concurrent assertion-free infrastructure test is not brought; the entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Testing | Run fails on the runner's deprecations and warnings | Deviation (decided) | No setting in `vitest.config.mjs`, `infra/jest.config.js` or `playwright.config.ts` fails a run on the runner's own warnings; the entry is in [the deviations record](development-standards-deviations.md) (EWM-232, decided at promotion on 5 Dec 2026). | Deviation entry |
| Testing | Whole suite in the PR gate needs a job time limit | Not met | No `timeout-minutes` in `ci.yml` | EWM-209 |
| Continuous integration › Production build | Build fails on any unaccepted warning; accepted warnings recorded in the build tool's config with text, reason and lift condition | Deviation (decided) | Next.js has no setting that fails `next build` on a warning, and the standards rule out a reader of the build's output built by the project. The CDK synthesis fails on any warning annotation nobody acknowledged (`make test-infrastructure`, EWM-233). The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › The gate | Local gate applies deterministic formatters, names files changed; CI checks format strictly | Not met | No formatter is configured: nothing in `Makefile`, `scripts/lib/ci-stages.sh` or `projects/marketing/package.json` | EWM-229 |
| Continuous integration › The gate | Every formatter runs on every invocation, infra included via a one-shot container | Not met | As above: no formatter set exists, and `infra/` joins none | EWM-229 |
| Continuous integration › Workflows | Every job sets `timeout-minutes` | Not met | No `timeout-minutes` in `ci.yml` or `deploy.yml` | EWM-209 |
| Continuous integration › Workflows | One aggregate job carries the verdict; merge and release wait on it; protection requires it by name | Deviation (proposed) | `ci.yml` job `CI` exists, and the release path waits on it (`dispatch-deploy` `needs: [ci]`, `verify-publishable-revision.sh` `check_name=CI`). `main` requires `CI` (read on 30 Nov 2026, recorded on card EWM-201), but the ruleset on `staging`, where cards merge, requires no check and no review, as the decision record above states. The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Workflows | A deployment runs in its environment's own concurrency group that cancels nothing in progress | Deviation (proposed) | `.github/workflows/deploy.yml` `concurrency.cancel-in-progress` is true off `main`, as `specs/decisions/production-on-s3-and-cloudfront.md` decides. The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Workflows | Dependencies and images cached across jobs, keyed on each lock file and its manifest | Deviation (decided) | `ci.yml` has no cache step, and every check job runs `make ci-images deps deps-workspace` again, as the entry in [the deviations record](development-standards-deviations.md) records (EWM-235, decided at promotion on 5 Dec 2026). `deploy.yml` `setup-node` keys its cache on `infra/package-lock.json` and `infra/package.json`. | Deviation entry |
| Continuous integration › Runners | A `workflow_dispatch` workflow offers an unticked "GitHub-hosted for this run" checkbox | Deviation (decided) | The repository is public, so every job runs on GitHub-hosted runners and each job pinned to them says why beside its `runs-on`; Jose Diaz decided at promotion on 5 Dec 2026 not to bring the runner-target and persistent-runner rules while it is. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Runners | Every job follows the selected target, deployments included; only `runner-target` and outside-network jobs pin hosted runners, each with a comment saying why | Deviation (decided) | The repository is public, so every job runs on GitHub-hosted runners and each job pinned to them says why beside its `runs-on`; Jose Diaz decided at promotion on 5 Dec 2026 not to bring the runner-target and persistent-runner rules while it is. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Runners | Persistent runners: workspace cleaned before checkout; per-job Compose project names; volumes removed afterwards | Deviation (decided) | The repository is public, so every job runs on GitHub-hosted runners and each job pinned to them says why beside its `runs-on`; Jose Diaz decided at promotion on 5 Dec 2026 not to bring the runner-target and persistent-runner rules while it is. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Runners | Steps use only what every runner target guarantees; tooling in containers | Deviation (decided) | The repository is public, so every job runs on GitHub-hosted runners and each job pinned to them says why beside its `runs-on`; Jose Diaz decided at promotion on 5 Dec 2026 not to bring the runner-target and persistent-runner rules while it is. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Runners | Capped-registry login through an OIDC login-only role, in a Docker configuration of the job's own; anonymous pull with a warning when no login is possible | Deviation (decided) | The repository is public, so every job runs on GitHub-hosted runners and each job pinned to them says why beside its `runs-on`; Jose Diaz decided at promotion on 5 Dec 2026 not to bring the runner-target and persistent-runner rules while it is. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Continuous integration › Runners | CI runs the workflow linter over every workflow and GitHub's full-SHA pin policy | Not assessed | CI's `Lint` job runs actionlint over every workflow (`make lint-workflows`, EWM-204), and every external action is named by its full commit with the release beside it (EWM-205). Whether GitHub's pin policy is on is a hosting setting this report did not read | — |
| Supply chain › CI | A job that can obtain cloud credentials runs only after the action-pin checks have passed | Not assessed | The repository/organisation Actions pin policy is a hosting setting, not in the repository nor among the facts read on 30 Nov 2026 | — |
| Supply chain › CI | Each environment's deployment assumes its own role; the production role trusts only the production branch; checks get read-only roles | Deviation (proposed) | One role (`github-action`) publishes both environments, as `specs/decisions/production-on-s3-and-cloudfront.md` decides. The check jobs use their own login-only role (`CI_IMAGES_ROLE_ARN`). The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Supply chain › CI | External actions pinned by full commit SHA with release comment; GitHub's pin policy on | Not assessed | Every external action in `ci.yml` and `deploy.yml` is named by its full commit with the release in a trailing comment (EWM-205); only `./.github/actions/select-runner` is referred to by path. Whether GitHub's pin policy is on is a hosting setting this report did not read | — |
| Supply chain › CI | A release build holding credentials installs only lockfile entries with scripts withheld, fetches nothing else; work not needing credentials runs elsewhere | Not met | `deploy.yml` runs `npm ci` in `infra` under that workspace's `.npmrc`, which withholds install scripts, and the live-check browser's install passes `--ignore-scripts` (EWM-205). It still installs that browser after "Assume the deployment role" (EWM-209). How that install gets its package is a decided deviation, in [the deviations record](development-standards-deviations.md). | EWM-209 |
| Supply chain › Dependencies | Every ecosystem's lockfile committed; every CI/release install is the frozen install | Deviation (decided) | Both `package-lock.json` files are committed, and `npm ci` is used in `scripts/ensure-app-dependencies.sh` and the Deploy step "Install infrastructure dependencies". The Deploy step "Install the live-publication browser" is not a frozen install: it installs the `playwright` version the site's lockfile pins. Jose Diaz decided to keep it (EWM-249, Won't do, 5 Dec 2026); the entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Supply chain › Dependencies | A stock lockfile linter pinned to an exact version holds sources to the expected registry over HTTPS with integrity | Deviation (proposed) | No lockfile linter, as Jose Diaz decided on EWM-205 (30 Nov 2026). The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Supply chain › Dependencies | Third-party tools and images pinned to an exact version with a single version source read by automated updates | Deviation (proposed) | Node's major is written in each of the places the entry names, with no single source, a decided entry in [the deviations record](development-standards-deviations.md) (EWM-245). Actions are named by full commit and the duplication detector is held at an exact version (EWM-205). The `tools` stage of the `Dockerfile` holds ShellCheck and actionlint to exact package versions but names its base image by release line (EWM-204). Pinning images to a major, as `specs/decisions/verification-gate-tiers-and-ci-parity.md` decides, is a proposed entry in the same record, which now names the `tools` image too. | Deviation entry |
| Supply chain › Dependencies | Automated updates respect the 3/7/7-day waits; a vulnerability fix the same day | Not assessed | Met through the board's recurring dependency card, which the repository cannot show | — |
| Supply chain › Dependencies | Majors only through a deliberate change; minors and patches auto-merge only behind required green CI | Not assessed | A process carried by the board's dependency card. `staging`, the integration branch, requires no check (read on 30 Nov 2026, recorded on card EWM-201) | — |
| Infrastructure and databases › Infrastructure and data retention | Environment differences declared as capabilities, never branches on the environment name | Deviation (decided) | `infra/index.ts` `siteEnvironment` declares capabilities (`access`, `searchIndexing`, `protectedFromDeletion`) and refuses unknown names. `.github/workflows/deploy.yml` steps "Verify required SSM parameters" and "Read the staging credentials from Parameter Store", and `readInputFromEnv` in `projects/marketing/scripts/check-live-publication.mjs`, still test for `staging`; the entry is in [the deviations record](development-standards-deviations.md) (EWM-247, decided at promotion on 5 Dec 2026). | Deviation entry |
| Infrastructure and databases › Infrastructure and data retention | Object storage buckets have lifecycle rules | Not met | `SiteBucket` in `infra/index.ts` declares no `lifecycleRules`. It was a decided deviation (EWM-247) because every deploy removed what the last one left; EWM-246 now keeps every earlier release's fingerprinted files (`Upload fingerprinted assets` in `.github/workflows/deploy.yml` has no `--delete`), which is the condition the entry named for reopening, so it is listed as reopened in [the deviations record](development-standards-deviations.md). | EWM-256 |
| Security › At every level | An audit that could not run is never a pass; outages get bounded retries and are recorded as incomplete | Deviation (proposed) | `tools/audit-gate` fails as could not run when npm gives no complete audit report (`assertCompleteAuditReport` in `evaluate-audit-report.js`, `describeMissingAuditReport` in `run.js`), and says so when the advisory service could not be reached, so an audit that could not run is never a pass. It does not retry, and an outage ends as a failure, not as incomplete. The proposed entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Security › At every level | Time-boxed exceptions as versioned data with a start date and an expiry no more than a month later; gate fails on malformed or expired entries | Deviation (decided) | `config/audit-allowlist.json` entries are pinned by advisory and scope, and `assertWellFormedAllowance` and `evaluateAuditReport` fail on malformed, expired and unused entries and on an expiry later than a month after the day the gate runs (`assertWithinOneMonth`, EWM-248). No entry records a start date: Jose Diaz left the field out of EWM-248 at promotion on 5 Dec 2026, and the version history shows when each entry was granted or renewed. The entry is in [the deviations record](development-standards-deviations.md). | Deviation entry |
| Security › At every level | A maintained static security analyser pinned to an exact version runs maintained rule sets over every tracked source file in the project's languages, tests included; a false positive is accepted by one rule's inline suppression with its reason | Not met | None in `.github/workflows/ci.yml`, `Makefile` or `scripts/lib/ci-stages.sh`, and a search for `semgrep`, `codeql`, `snyk` and `njsscan` finds only `docs/template-adoption.md` besides this report, which set Semgrep aside under an earlier reading. `eslint-plugin-sonarjs` is used only as the complexity shape gate in `projects/marketing` | EWM-250 |
| Security › At every level | Maintained secret scanner in CI reads every tracked file, or, in a public repository, the host's push protection refuses a push carrying a credential; false positives in its allow list with reasons | Not assessed | No scanner in `.github/workflows/ci.yml`, `Makefile` or `scripts/lib/ci-stages.sh`. In a public repository the standards accept the host's push protection in its place, where the README says which credential kinds the host does not recognise: `README.md` § The repository is public says that and names them (EWM-199). That the setting is on is a hosting setting this report did not read | — |

Code behaviour, for a code review (not assessed in this run):

- How these standards are met (1): each gate's behaviour on empty or unusable input, beyond the audit gate.
- Git and code review (2): reversals of a decision record named in the change; approvals given through the review feature.
- Documentation and specifications (2): a specification and a decision record corrected in the same change as the behaviour.
- Test coverage (1): a new test proven by breaking and restoring the code it covers.
- Baselines and recorded figures (3): a re-recording attributes its delta; reductions re-recorded as readily as rises; tool-version re-records in their own commit.
- Testing (4): each behaviour tested once, at the lowest level that proves it; a regression test kept at the lowest reproducing level; the Calendly stand-in (`projects/marketing/test/calendly-mock.tsx`) has what it hides recorded or tested.
- Architecture (18): time-dependent results testable at a chosen moment; operational versus programmer errors; no silent catch; safe user-facing messages. The rest need a server, a store, an outbound call or realtime, which the site has none of.
- Authentication and sessions (8): not applicable, because the site has no sign-in.
- Infrastructure and databases (3): not applicable, because the site has no database.
- Security (7): a credential that reached the repository is rotated. The rest need a credentialed outbound call, a notification, a signed URL or an upload, which the site has none of.
- Observability (1): logs hold no secrets or personal data. Only the cloud account can show this.
- Deployment (1): a request the new release no longer recognises is answered as out of date.
- Performance (1): not applicable, because the site has no API.
