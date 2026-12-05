# Development standards assessment

Assessed on 2026-09-16 against the standards published at
https://curipedia.aircury.net/development-standards

## Position

| Dimension                          | Code | Agreed | Observed | Outcome        |
| :--------------------------------- | :--- | :----- | :------- | :------------- |
| Code review                        | R    | R3     | R3       | Meets          |
| Documentation and specifications   | D    | D2     | D2       | Meets          |
| API contracts and interoperability | I    | —      | —        | Not applicable |
| Test coverage                      | C    | C2     | C2       | Meets          |
| E2E testing                        | E    | E2     | E2       | Meets          |
| Static analysis                    | L    | L2     | L2       | Meets          |
| Security                           | S    | S2     | S2       | Meets          |
| Deployment                         | Y    | Y2     | Y2       | Meets          |
| Observability                      | O    | O1     | O1       | Meets          |
| Backups and recovery               | B    | —      | —        | Not applicable |
| Performance                        | P    | P2     | P2       | Meets          |
| Uptime commitment                  | U    | U1     | U1       | Meets          |
| Support SLA                        | T    | T1     | T1       | Meets          |
| Accessibility and browser support  | A    | A2     | A2       | Meets          |

## Agreed levels below the published minimum

The agreed levels for `C`, `S`, `O`, `U` and `T` sit below the published
minimum for a production product (`C3 S3 O2 U2 T2`).
They are deliberate deviations, recorded in the `README.md` with the reason for
each one, and they are not gaps.
Every one of them is met at the level agreed, so none appears as a gap.

## Gaps

Every scored dimension meets its agreed level.

Remaining repository-requirement failures:

- There is no `.editorconfig` in the repository, and no checker verifies it.
- The development image's `Dockerfile` sets no non-root `USER`, so the tools
  run as root against the bind-mounted working tree and can leave root-owned
  files in it.

## Dimensions that meet the agreed level

### R — code review (R3)

- Agreed: R3. Observed: R3.
- Evidence: `.github/CODEOWNERS` carries a single catch-all rule naming three
  handles, each verified to resolve.
  Branch protection on `main` requires the `CI` status check and one approving
  review from a code owner, dismisses stale approvals, and blocks force pushes
  and deletions.
  `staging` requires no review: a repository ruleset lets only administrators
  create, update, force-push to or delete it
  ([Publish production from main on the staging design](specs/decisions/production-on-s3-and-cloudfront.md)).
- On `main` the protection binds every account, the repository
  administrators included (`enforce_admins` is on), and no user, team or app
  may skip the required review.

### D — documentation and specifications (D2)

- Agreed: D2. Observed: D2.
- Evidence: `README.md` explains the requirements, first-time setup, the
  day-to-day commands, the architecture, the deployment, and how to contribute.
  `specs/features/` holds specifications for the home, contact, partnerships,
  team and legal pages, for site chrome, document metadata, search visibility,
  security headers and accessibility inspection, for workspace setup and app
  packaging, and for staging and production deployment.
  `specs/decisions/` holds six topic records.
  `AGENTS.md` is present, and the project is worked by agents.
- D3 is neither agreed nor claimed: no document names an owner or source of
  truth, and the project keeps no improvement audit in `/IMPROVEMENTS.md` or on
  a delivery board.

### C — test coverage (C2)

- Agreed: C2 (50% of lines, 50% of files). Observed: C2.
- Evidence: Vitest with the v8 provider covers the app; a listing of `*.test.*`
  and `*.spec.*` files, excluding dependencies, is 64 files.
  Measured on 2026-12-05 over the product code (`app/`, `components/` and
  `lib/`): 98.6% of lines, 98.18% of statements, 99.31% of functions and
  93.93% of branches.
  `config/coverage-thresholds.json` pins the enforced thresholds just under
  each figure, with the measurement and its date beside them.
- The coverage tools' own settings enforce it in CI. Vitest holds the product
  code to those thresholds, and its per-file minimum fails the run naming every
  measured file with no covered line, across the product code, the site
  scripts, `tools/` and the root scripts. Jest does the same for every
  `infra/` source on the whole infrastructure run. The files half of C2 is met
  more strictly: every measured file has a covered line unless its tool's
  exclusion list names it, marked `exempt:` or `owed:` with its reason.
- The tests cover behaviour rather than markup: the booking dialog's escape
  handling, scroll lock and restore, the provider's context and its refusal to
  be used without one, and the software tabs. Each page section carries one
  rendering assertion, so a component that throws is caught without asserting
  presentational detail line by line.

### E — E2E testing (E2)

- Agreed: E2. Observed: E2.
- Evidence: `projects/marketing/e2e/` holds `smoke.spec.ts` (the home page and
  the site's one interactive path, opening the booking dialog) and one spec for
  each of the other pages and behaviours, among them `partnerships.spec.ts`,
  `security-headers.spec.ts` and `accessibility.spec.ts`.
  The `Browser tests` CI job runs them in Playwright's official image, pinned to
  the same version as `@playwright/test`.
- Hosted CI runs the suite on two workers, and the gate elsewhere (at a desk
  and on an Overboards worker) on one, against the built export served by
  `npm run start:export`, which applies the same headers the CDN sends and starts
  no file watcher. `make up-prod` runs the same command on the port `make up`
  uses, so the production bundle and the dev server share one address.

### L — static analysis (L2)

- Agreed: L2. Observed: L2.
- Evidence: the agreed level is recorded in the `README.md` commitment, and CI
  permits no errors from the TypeScript check over the app and the
  infrastructure, or from ESLint, which `make lint` runs over the app, `tools/`,
  `infra/` and the root `scripts/`. The app's lint and the infrastructure's also
  fail on any warning (`eslint --max-warnings 0`), while a file named to a
  narrowed app lint that ESLint does not read is not itself a warning
  (`--no-warn-ignored`). In the app and the infrastructure, the lint reads the
  project's type information and rejects a promise nobody awaits or handles and
  an async function passed where a callback returning nothing is expected
  (`@typescript-eslint/no-floating-promises`,
  `@typescript-eslint/no-misused-promises`). Every linted area requires an
  inline suppression to give its reason in the comment
  (`@eslint-community/eslint-comments/require-description`, which leaves a
  comment that closes a suppression or declares a global alone) and fails on a
  suppression that suppresses nothing (`reportUnusedDisableDirectives: "error"`).
  Three shape gates hold the tree against recorded baselines: file size against
  an 800-line ceiling (`file-size-budgets.txt`, empty), duplication as a
  proportion per area (`duplication-budgets.json`), and complexity as counts per
  file per rule (`shape-lint-baseline.json`, which records two rules for
  `e2e/certifications-buttons.spec.ts`: `sonarjs/assertions-in-tests` and
  `sonarjs/no-skipped-tests`, two each).
- The app's compiler runs `strict` with `noImplicitOverride`,
  `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `noUnusedLocals`,
  `noUnusedParameters` and `noUncheckedSideEffectImports`
  (`projects/marketing/tsconfig.json`). The app's lint states the standard's
  three TypeScript rules in its own configuration rather than leaving them to
  the presets: an explicit `any` and a type-only import without its `type`
  marker are errors everywhere it reads, and a non-null assertion is an error in
  `app/`, `components/` and `lib/`, test files excepted
  (`projects/marketing/eslint.config.mjs`). The infrastructure's lint holds the
  same three, a non-null assertion being allowed under `infra/test/` only
  (`infra/eslint.config.mjs`).
- The complexity gate also records the `eslint-plugin-sonarjs` version it was
  measured with (`shape-plugin-version.json`); `npm run lint` and the gate both
  fail when the lock file resolves another version, so a plugin bump cannot be
  verified by the lint pass alone.
- `make lint` also runs knip's dependency checks over
  `projects/marketing/package.json` and `infra/package.json`, so a declared
  package nothing references, or an undeclared import, fails CI; the packages
  knip cannot see referenced are excused in that workspace's own `knip.jsonc`
  (`projects/marketing/knip.jsonc` or `infra/knip.jsonc`), each with its reason,
  and an excuse matching nothing fails too.
- Each gate offers check, report and update; the file size and complexity
  gates also add the apply-drift verb, which `make shape-apply-drift` runs
  for both and CI never does.
- Duplication budgets are per area in `duplication-budgets.json`. CDK assertion
  tests repeat their template shapes deliberately, which is why test areas carry
  their own budgets. The infrastructure tests (`infra/test`) and the marketing
  tests (`projects/marketing/test`) are each budgeted apart from their source.

### S — security (S2)

- Agreed: S2. Observed: S2.
- Evidence: dependency updates come from a scheduled task rather than from
  Renovate or Dependabot.
  The delivery board named in `README.md § AI delivery board` carries the
  recurring card `EWM-1`, "Recurrent: Update patch, minor and security
  dependencies", which Overboards runs daily: it updates every declared
  dependency within its compatibility family, audits each ecosystem, takes the
  upgrade an open advisory requires, and files a card for each newer major.
  Neither bot is configured, and GitHub's automated security fixes are off.
  The `Audit` CI job runs `tools/audit-gate` over each ecosystem and fails on any
  high or critical advisory in every installed dependency, development tooling
  included; an audit that cannot be run is a failure rather than
  a pass, and exceptions are versioned data in `config/audit-allowlist.json`
  pinned to an advisory identifier with an expiry. The file holds a list per
  scope, and a list may hold any number of exceptions, none included; read the
  file for what is recorded at any moment. The gate reports an exception as
  expired once its expiry passes, or as unused once a fixed copy ships.
  `config/security-headers.json` is what the deployed site sends for the content
  policy, sniffing, transport, framing and referrer headers, read by the CDN
  stack in `infra/index.ts`, and the live check after each publication holds
  every page response to the transport, sniffing, framing and referrer values it
  declares. The policy is enforcing, never report-only, and its `script-src`
  carries no `'unsafe-inline'`.
- The static export inlines Next's RSC payload, and a static file behind
  CloudFront cannot carry a per-response nonce, so `script-src` lists a
  `sha256-` hash for each inline script, collected from the built HTML at synth
  time.
- `style-src` keeps `'unsafe-inline'`: the standards allow a documented
  exception where the asset class cannot execute, and CSS cannot.
- Known limitation: because the policy names a hash per inline script, it is
  specific to one build's markup. A deployment updates the policy before the new
  documents are uploaded, so for that window the CDN could answer the previous
  build under the new policy. Production is public
  (`specs/features/production-deployment/spec.md`,
  `specs/features/search-visibility/spec.md`).
  `infra/index.ts` `withPublishedHashes` and the deploy workflow's
  "Download the page documents currently published" step keep the hashes of the
  currently published documents in the new policy, which is the overlap the tree
  already has for that window.

### Y — deployment (Y2)

- Agreed: Y2. Observed: Y2.
- Evidence: `.github/workflows/deploy.yml` publishes the site, rebuilding
  nothing: it downloads the export the dispatching CI run checked. It
  is never triggered by a push: `ci.yml`'s `dispatch-deploy` job dispatches it
  against `staging` or `main` once every check has passed. It authenticates
  through OIDC with no stored AWS credentials, and the infrastructure is defined with CDK in `infra/`.
  `infra/index.ts` selects production when `ENVIRONMENT` is `production`
  (`www.elemwave.com`, public, search indexing allowed) and staging otherwise.
  Production is specified in `specs/features/production-deployment/spec.md`.
  The workflow writes `version.json` into the published export and has an
  "Observe the live environment" step (`scripts/check-live-publication.mjs`)
  that reads that document back from the live site and checks the revision. It
  also holds the home page, the revision marker, the nested page and the
  not-found page to the transport, sniffing, framing and referrer values
  `config/security-headers.json` declares (the content policy it declares is
  judged on the home page only, for its presence, its enforcing mode and the
  browser's refusals, not by value), and fails when one of the home page's own
  scripts or styles is not answered 200 with its type or a script error is
  raised while it loads.
  A publication started by hand must give a reason, every run's name shows its
  reason, revision and environment, and no publication removes an earlier
  release's fingerprinted files, so a page left open across a release keeps
  working.
  Publication concurrency is `deploy-${{ github.ref_name }}`.
  For staging, a "Verify required SSM parameters" step gates the basic-auth
  parameters before deploy. Production takes no basic-auth parameters, so that
  step does not run there.

### O — observability (O1)

- Agreed: O1. Observed: O1.
- Evidence: CloudFront publishes `Requests`, `4xxErrorRate` and `5xxErrorRate`
  for the staging distribution, and each returned fourteen daily datapoints when
  checked on 2026-09-09 — production records errors and relevant operations.
  CloudWatch retains them without configuration: one-minute data for fifteen
  days, five-minute for sixty-three, one-hour for four hundred and fifty-five.
- The site is a static export with no process of its own, so there is nothing to
  start, stop or instrument beyond what the CDN reports.
- This rests on AWS defaults rather than on anything this repository declares.
  Nothing here would fail if the account stopped publishing them.
- Per-URL detail is not available: the metrics are per-distribution, so a rise in
  4xx is visible but the page causing it is not.

### P — performance (P2)

- Agreed: P2. Observed: P2.
- Evidence: `projects/marketing/performance-budget.json` records the scenario,
  three metrics and their numerical limits, with the measurement and its date
  beside them.
  `scripts/check-performance-budget.mjs` measures the export and fails the
  `Performance budget` CI job when a limit is exceeded; its own tests run
  alongside it.
  [`docs/performance-budget.md`](performance-budget.md) documents the metrics and
  what changing a limit means.
- The budget covers image and total weight as well as JavaScript. Recorded on
  2026-09-17 in `performance-budget.json`: the export is 7,268,475 bytes, of
  which gzipped JavaScript is 207,200 bytes, so a JavaScript-only budget would pass regardless of what the
  site actually weighs.

### U — uptime commitment (U1)

- Agreed: U1. Observed: U1.
- Evidence: the `README.md` states that no availability target is guaranteed and
  that availability is not measured.

### T — support SLA (T1)

- Agreed: T1. Observed: T1.
- Evidence: the `README.md` names the Elemwave Web Marketing board as the
  channel for reporting a problem, and states that no response time is
  guaranteed.

### A — accessibility and browser support (A2)

- Agreed: A2. Observed: A2.
- Evidence: `browserslist` in `projects/marketing/package.json` declares Chrome
  and Edge 111, Firefox 128 and Safari 16.4, and the specs run across
  `chromium`, `firefox`, `webkit` and `mobile-chromium`, with three exclusions
  in `playwright.config.ts`: `accessibility.spec.ts` and
  `visual-regression.spec.ts` run on `chromium` only, and `nav-drawer.spec.ts`
  on `mobile-chromium` only.
  [`docs/browser-support.md`](browser-support.md) records the list.
- The declared list is wider than the tested set in one respect: it names version
  floors, and the suite runs whichever version the pinned image ships. That
  difference is recorded where the list is declared, as the standards require.
- The standards' A2 now asks for an automated scan against the WCAG A and AA rules
  up to 2.2, a visible focus indicator at every Tab stop, and no horizontal
  scrolling at phone width (375 px). `e2e/accessibility.spec.ts` scans every
  covered page at the desktop width and at 375 by 812 with `target-size`
  (WCAG 2.2's 2.5.8) enabled by name on top of axe's default rule set, and fails
  a page that scrolls sideways at 375 px. It also walks every
  Tab stop of every covered page at the desktop width and fails a stop that looks
  the same focused and unfocused, naming the page and the element. The covered
  pages are a named list in that file, held to the routes by a note beside
  `NAV_ITEMS` and `LEGAL_PAGES` in `projects/marketing/lib/site-content.ts`
  rather than by a test, as the standards accept where the routes are few.

## Repository requirements

These requirements apply to every repository and are not scored as dimension
levels.

- `README.md` is present and explains installation, startup, the day-to-day
  commands, the architecture, and how to contribute.
- `Makefile` is present, and a bare `make` lists the targets with descriptions.
  `make up` and `make init` exist.
  `make ci`, `make ci-stage` and `make ci-stages` exist, so the project has a
  single command that runs the checks and a diagnostic that reprints one stage.
  `lint` accepts `FILES` and `test-infrastructure` accepts `PATHS`.
  `make urls` reprints the published addresses without restarting.
  A seed command is not required: the project loads no data.
- The development container has no `USER`, so the tools run as root against the
  bind-mounted working tree and can leave root-owned files in it.
- `.editorconfig` is absent, and no checker verifies it.
- The trunk is named `main`. `.github/workflows/ci.yml` and
  `.github/workflows/deploy.yml` treat `main` as the default-branch trunk that
  publishes production.
- Commit subjects carry the card's public key as a leading bracketed prefix
  (`[EWM-16] docs: …`), then a Conventional Commits subject, as
  `FRAMEWORK.local.md` § Card commit subjects requires.
- `.github/workflows/ci.yml` runs checks on pull requests and on push to
  `staging` and `main`. `.github/workflows/deploy.yml` publishes.
  Publication concurrency is `deploy-${{ github.ref_name }}`.
  Runner selection is configurable through `ACTIONS_RUNNER_TARGET`: the
  `runner-target` job ("Require runner target") in `ci.yml` resolves it via
  `.github/actions/select-runner/action.yml`.
  The repository is public, so the variable must stay `github-hosted` while it
  is, and no self-hosted runner may be reachable from the repository: the
  reason is in [`README.md` § Verification › Where CI runs](../README.md#where-ci-runs).
- Staging is excluded from search engines: the distribution sends
  `X-Robots-Tag: noindex, nofollow` and the whole environment is behind basic
  auth.
  Production is specified to be indexed
  (`specs/features/search-visibility/spec.md`).
  `projects/marketing/app/robots.ts` publishes a robots policy.
- `.claude/skills` is a symlink to `../.agents/skills`.

## Not applicable

- `I` — the site exposes no HTTP API.
  It is a static export (`output: "export"`), and booking is handed to
  Calendly's own popup modal (`specs/decisions/calendly-popup-modal-booking-dialog.md`);
  no route handler remains in the tree.
- `B` — the project retains no data of its own.
  The site is not rebuilt at deployment: Deploy republishes the export CI
  already checked, the staging bucket is declared with a destroy removal
  policy and republished each time, and scheduling data is held by Calendly.

## Unresolved

None.
