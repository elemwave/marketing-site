# Development standards deviations

Each entry names what the site does not follow, why, and the condition that reopens it.
Entries under `## Requirements` run in the order of the sections of the [published development standards](https://curipedia.aircury.net/development-standards), so a new entry goes in its section's place, after the entries already there for that section, never at the end of the list.
An entry marked as proposed was written from card EWM-201 and awaits Jose Diaz's confirmation.
An entry marked as decided records a decision a person has already taken.

## Levels below the published minimum

- `U1` (minimum `U2` for a static public site) — no availability target has been agreed with Elemwave.
  Reopen when: an availability target is agreed with Elemwave.
  The level is agreed; this reopening condition is proposed and awaits Jose Diaz's confirmation.
- `T1` (minimum `T2` for a static public site) — no support response times have been agreed.
  Reopen when: response times are agreed with Elemwave.
  The level is agreed; this reopening condition is proposed and awaits Jose Diaz's confirmation.

## Requirements

- **Where the release path can read approvals, it checks them too** (required from `R2`).
  Not brought to marketing-site: the release path checks the `CI` run that checked the revision and that the revision is reachable from the branch, and reads no approval, as EWM-234 decided on 5 Dec 2026.
  Until `main`'s protection is applied, an administrator can merge into `main` without review: see the entry below on `main`'s protection exempting administrators.
  Reopen when: the release path can read approvals without a credential it does not already hold (`deploy.yml` already holds `actions: read` and a token), or `main`'s protection is applied and then stops binding every account.
- **Every commit carries its card's reference at the front** (Git and code review › At every level).
  Not brought to two subjects, `docs: record the example revision checked on <date>` and `chore(release): open the next release`: each records a fact and changes no behaviour, its subject is the whole explanation, and both are written by routines shared across Aircury's projects.
  Every other commit names its card, as `FRAMEWORK.local.md` § Card commit subjects states (EWM-236, 5 Dec 2026).
  Reopen when: a card-less commit of any other kind lands on `staging`.
  The entry goes when the standards admit commits without a card.
- **`main`'s protection exempts administrators and lets `j-d` skip review** (required from `R3`: one approval through review on every change before it reaches production).
  Decided by Jose Diaz on 6 Dec 2026 on release pull request #103: EWM-234's merge actions, which make the protection bind every account, are not run yet, because every merge into `main`, releases included, would then wait for a code owner's approval.
  As read by Jose Diaz on 10 Dec 2026 (card EWM-266), `main` requires the `CI` check (strict) and one code-owner approval and dismisses stale approvals, but the repository administrators are exempt and `j-d`, a repository administrator, may skip the required review; release pull request #103 was merged by `j-d` with no review.
  [Bind every account to `main`'s protection, with no review bypass](/specs/decisions/main-protection-binds-every-account.md) records the protection decided for when the merge actions are run.
  Reopen when: EWM-234's merge actions are run and a read of `main`'s protection shows administrators enforced and no review bypass allowances.
- **Documentation links are not checked in CI** (required from `D2`: CI checks that every relative link in the README, `docs/` and `specs/` resolves, with decision records, specifications and skills cited as links and root paths written from `/`).
  Proposed, awaiting Jose Diaz's confirmation.
  The repository tracks 54 Markdown files, and the README, `docs/` and `specs/` hold 42 relative inline links, both measured at `6b41113693408385cc08bfb525684a42d554f69a`.
  A scan on 30 Nov 2026, recorded on card EWM-217, found only the references that card corrected, and that card has landed.
  Reopen when: a dangling reference is found again after EWM-217 has landed.
- **The agent guidance has no size budget checked in CI** (required from `D2` in a project worked by agents).
  Proposed, awaiting Jose Diaz's confirmation.
  `FRAMEWORK.local.md` is 263 lines, measured at `6b41113693408385cc08bfb525684a42d554f69a`.
  Reopen when: `FRAMEWORK.local.md` passes 300 lines.
- **No glossary of the product's own terms** (required from `D2` in a project worked by agents: a glossary at the repository root that the agent guidance points to).
  Proposed, awaiting Jose Diaz's confirmation.
  The repository has no glossary. The site keeps no domain model of its own: its terms are those of its published copy, and its specifications describe pages and their publication.
  Reopen when: a card finds one concept named two ways across the code, the specifications or the cards.
- **`CLAUDE.md` points to `AGENTS.md` instead of importing it** (required by "Documentation and specifications": each tool's entry file loads `AGENTS.md` by a symlink or an import, never a copy).
  Proposed, awaiting Jose Diaz's confirmation.
  EWM-208 replaced the copies of `AGENTS.md` with a pointer, as the example project does, in the project-owned section only: that section sends the reader to `AGENTS.md` and `FRAMEWORK.local.md`. The framework-managed section, which framework updates manage, is still repeated word for word from `AGENTS.md`. `GEMINI.md` was deleted, unused. The card gives no reason for a pointer over an import.
  Reopen when: a run started through `CLAUDE.md` breaks a rule that only `AGENTS.md` states.
- **Differences between environments are declared as capabilities, never as branches on the environment's name** (Infrastructure and databases › Infrastructure and data retention).
  Brought to `infra/index.ts` only, where `siteEnvironment` declares access, search indexing and protection from deletion. Not brought to the two staging-only steps of `.github/workflows/deploy.yml` or to `readInputFromEnv` in `projects/marketing/scripts/check-live-publication.mjs`, which still test for `staging`: the workflow reads the staging credentials before synthesis, so it cannot ask `siteEnvironment` first, and the environment is one of the two names the workflow's branch `case` chooses, any other being refused by `siteEnvironment` (EWM-247, narrowed at promotion, 5 Dec 2026).
  Reopen when: a third environment is added.
- **Object storage buckets have lifecycle rules** (Infrastructure and databases › Infrastructure and data retention).
  Not brought to `SiteBucket`: it keeps every earlier release's fingerprinted files under `_next/static/` on purpose (EWM-246), so a page left open across a release keeps working. They are build output, rebuilt from the repository and named by their content.
  No age-based rule either: S3 counts an expiry from each object's last write, and the live release's files are written only by a deploy, so a rule would also delete files the live site serves whenever no deploy happens within its age.
  Decided at promotion, 6 Dec 2026 (EWM-256).
  Reopen when: the bucket is versioned; the fingerprinted files kept under `_next/static/` pass 1 GB in either environment's bucket; or the deploy gains a way to tell which fingerprinted files no live release references.
- **A test run fails when a test did not really run or checked nothing, and on the test runner's own warnings** (development standards, "Testing").
  Brought to marketing-site in part: the unit test run refuses a focused test and an assertion-free test, and the infrastructure test run refuses an assertion-free test. Not brought:
  - Failing a run on a to-do test.
  - Failing a run on a skip that gives no reason, beyond what the complexity lint's test rules already report.
  - Refusing a focused test in the infrastructure test run.
  - Failing a concurrent infrastructure test (`it.concurrent`) that makes no assertion: Jest runs no `beforeEach` hook for it, and no infrastructure test is concurrent.
  - Failing the unit, infrastructure and browser test runs on the runner's own deprecations, notices and warnings.

  No such failure is recorded in the project's history; the site's unit tests are already held for focused, assertion-free and skipped tests by the complexity rule set's test rules in `make lint`; and a deprecation that later becomes an error fails the full gate at the upgrade that brings it, where the person upgrading meets it (merit assessment adopted under `Skip clarifications`, EWM-232, 5 Dec 2026).
  Reopen when: a focused, to-do or skipped test, or an unread runner deprecation, is found to have let a defect through.

- **The linter rejects a non-null assertion (`!`)** (TypeScript rule).
  Brought to product code only: the app's lint rejects one in `app/`, `components/` and `lib/`, and the infrastructure's lint rejects one outside `infra/test/` (EWM-228). The unit tests, browser specs and infrastructure tests may still assert a value non-null (Jose Diaz, 30 Nov 2026).
  Reopen when: a unit test or browser spec is found to pass or fail wrongly because a non-null assertion hid an absent value, or the standard stops confining the rule to product code.
- **The code-shape gates do not reach every file** (development standards, "Static analysis › Code shape": the gates reach all the code in the repository, not only the application, infrastructure code and the CI gate's own scripts included).
  File length and complexity are held by the lint in the app, `tools/`, `infra/` and the root `scripts/`, in every JavaScript and TypeScript file the lint reads there (EWM-227). Not brought:
  - Duplication is measured in the app and `infra/` only (`SCANNED_PATHS` in `scripts/check-duplication-budgets.sh`), not in `tools/` or the root `scripts/`. Widening it means new areas in `duplication-budgets.json` and their figures, a change to the duplication gate the card left alone, and no clone there is recorded.
  - Shell scripts are measured for neither length nor complexity: no stock rule of the linters the repository runs reads a shell script's length, and ShellCheck judges correctness, not shape.

  Merit assessment adopted under `Skip clarifications`, EWM-227, 6 Dec 2026.
  Reopen when: a clone is found in `tools/` or the root `scripts/`, the duplication check moves to its tool's own threshold setting, or a stock rule that reads a shell script's length is available to the gate.

- **`staging` requires neither the `CI` check nor a review** (required by "Continuous integration › Workflows": protection requires the aggregate job by name; required from `R3`: review before merge).
  Proposed, awaiting Jose Diaz's confirmation.
  [Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md) states it: the ruleset on `staging` "requires no pull request and no review", the pipeline "lands work directly", and "a change an administrator makes to `staging`, the pipeline's included, is reviewed by nothing the host enforces; that is the residual this trade-off accepts". The ruleset is a repository setting that the record states; it was not read from the host.
  Reopen when: someone other than an administrator can change what lands on `staging`, or the ruleset no longer limits it to administrators.
- **CI runners follow the selected target and are prepared for persistent runners** (repository requirement, "Continuous integration › Runners").
  Not brought to marketing-site while the repository is public:
  - Deploy reading `ACTIONS_RUNNER_TARGET` through `.github/actions/select-runner`, and offering the GitHub-hosted checkbox on `workflow_dispatch`.
  - `dispatch-deploy` and `record-unpublished` in `ci.yml` following the selected target.
  - Preparation for persistent runners: cleaning the workspace before checkout, Compose projects named per job and their volumes removed.
  - The ECR Public login without the AWS CLI on the runner, in a Docker configuration of the job's own, with an anonymous pull and a warning when no identity token can be had.

  The repository is public, so every job runs on GitHub-hosted runners, which are fresh for every job; each job pinned to them says why beside its `runs-on` (Jose Diaz, at promotion, 5 Dec 2026).
  Reopen when: the repository becomes private, or it may otherwise select the internal runners.

- **Dependencies and images are cached across jobs rather than reinstalled in each one** (Continuous integration › Workflows).
  Not brought to `CI`: each check job installs and pulls inside containers (`make ci-images deps deps-workspace`), and on `staging`'s CI run 47544327693 (revision `41a6470`) that step, "Prepare images and dependencies", took 28 s to 43 s per job, about 80 s of a run of about 14 minutes, because the jobs run in parallel (decided when card EWM-235 was promoted, 5 Dec 2026).
  Reopen when: that step takes more than a minute in a job, or CI time is raised as a problem. Start then from the npm cache-directory mount the installs gained with EWM-224 (`OVERBOARDS_PACKAGE_CACHE_DIR`).
- **One deployment role serves both environments** (required by "Supply chain": each environment's deployment assumes its own role, and a role that can change production trusts only the production branch).
  Decided: Jose Diaz confirmed it on 7 Dec 2026. The requirement came with the development standards' change #57 of 25 Oct 2026, after the decision below, and was weighed against it.
  [Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md) keeps it: on 14 Sep 2026 a separate production role "was considered and rejected by the maintainer in favour of one role to administer" (EWM-20).
  What guards the production bucket is the repository ruleset `Protect staging`, in force since 6 Dec 2026: only administrators can create, update, force-push to or delete `staging`, so nobody else can change the workflow that runs from it.
  The site is static and public and holds nobody's data, and no change has reached `staging` that the ruleset should have refused.
  Reopen when: a change lands on `staging` that the ruleset should have refused; or access to the account that holds the role is available and the role is rebuilt.
- **Images are pinned to a major version** (required by "Supply chain": third-party tools and images are pinned to an exact version).
  Proposed, awaiting Jose Diaz's confirmation.
  [Run the verification gate in tiers from one stage declaration, and hold CI to it](/specs/decisions/verification-gate-tiers-and-ci-parity.md) pins images "to a major version, with Node on the major CI runs", and `tools/ci-gate/tests/image-provenance.test.js` enforces that. The record gives no further reason.
  The `tools` image the shell analysis and the workflow lint run in (EWM-204) names its base image by release line, `alpine:3.25`, and holds ShellCheck and actionlint to exact package versions.
  Reopen when: a new minor or patch release of an image breaks the gate or a release with no change in the repository.
- **No lockfile linter** (required by "Supply chain": a stock lockfile linter, pinned to an exact version, holds every source to the expected registry over HTTPS with integrity).
  Proposed, awaiting Jose Diaz's confirmation.
  Jose Diaz decided against a lockfile-lint stage on card EWM-205 (30 Nov 2026), because both lockfiles hold only `registry.npmjs.org` entries with `sha512` integrity, so a stage would guard a clean state.
  Reopen when: either lockfile holds an entry from another registry, over plain HTTP, or without an integrity hash.
- **Each third-party version has a single source, covered by automated dependency updates** (repository requirement, "Supply chain › Dependencies").
  Not brought to Node: its major is written in four places, `Makefile` `NODE_IMAGE`, the `Dockerfile`'s stage `base`, the default image of `scripts/check-duplication-budgets.sh` and `.github/workflows/deploy.yml` `env.NODE_VERSION`, and they stay. `tools/ci-gate/tests/image-provenance.test.js` fails when any Node image names a major other than the one the workflow runs, so they cannot drift apart at merge, and updates come from the board's recurring dependency card rather than an automated update tool (decided at promotion, 5 Dec 2026).
  Reopen when: the project adopts an automated update tool that reads one version file, or a Node move needs a copy beyond these four.
- **The release job's browser install is not a frozen install** (required by "Supply chain": every CI and release install is the frozen install).
  Decided: Jose Diaz moved EWM-249 to Won't do on 5 Dec 2026.
  The step "Install the live-publication browser" in `.github/workflows/deploy.yml` reads the `playwright` version from `projects/marketing/package-lock.json` and installs that version only. Its one dependency, `playwright-core`, is pinned in that lockfile to the same exact version and has no dependencies of its own, and npm does not let a published version's contents change, so nothing can float into the release job. Meeting the rule to the letter would run the whole site tree's install in the job that holds the deployment role, or add a second lockfile to keep equal to the site's on every Playwright bump.
  Reopen when: a Playwright release whose `playwright` or `playwright-core` declares a ranged dependency.
- **A newer staging publication cancels the one in progress** (required from `Y2`: deployments to one environment run one at a time, and no run cancels one in progress).
  Proposed, awaiting Jose Diaz's confirmation.
  [Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md) keeps it: "Staging runs still cancel a superseded run; production runs queue, so a newer run never cancels a publication partway through its upload."
  A production publication's own 35-minute limit can still stop it partway through its upload, and the decision record says so.
  Reopen when: a cancelled staging publication leaves staging serving a partly published site.
- **The automatic release does not compare the verified revision with the one production reports** (required from `Y2` by "Deployment": an automatic release compares the verified revision with the one production reports and never deploys an ancestor of it; when the histories have diverged, it fails for a person to look).
  Decided: Jose Diaz, 7 Dec 2026.
  On `main`, the job `dispatch-deploy` in `.github/workflows/ci.yml` dispatches Deploy only while the verified revision is still the branch's newest commit, so a late or re-run job for an older revision publishes nothing. It does not read `version.json` from the live site. `main` is never rewritten, so the tip of `main` is what production serves unless a person puts an earlier revision back by hand with Deploy, and a later publication of the tip is then the way forward.
  Card EWM-203 settled this smaller form in its merit assessment ("Smaller, adopted", 5 Dec 2026).
  Reopen when: an automatic publication leaves the site on an earlier revision than the one it served before.
- **An outage fails the audit: it is neither retried nor recorded as incomplete** (required "at every level" by "Security": an audit that could not run is never a pass, and an outage gets bounded retries and is recorded as incomplete).
  Proposed, awaiting Jose Diaz's confirmation.
  EWM-202 set the rule that an audit that cannot run fails, and left retries and an outage allowance out of its scope. `tools/audit-gate` ends as "could not run" with a non-zero exit when npm gives no complete report, saying when the advisory service could not be reached ([the workspace setup specification](/specs/features/workspace-setup/spec.md)), so a merge or release waits for the service rather than passing unaudited.
  Reopen when: an advisory-service outage holds up a merge or a release.
- **Time-boxed audit exceptions record a start date** (required "at every level" by "Security": a time-boxed exception is versioned data with a start date and an expiry no more than a month later).
  Not brought to `config/audit-allowlist.json`: no entry has a start field. The gate refuses an expiry later than a month after the day it runs, which needs no start date, and the version history shows when each entry was granted or renewed (EWM-248, narrowed at promotion, 5 Dec 2026).
  The entry is decided; the reopening condition below is proposed and awaits Jose Diaz's confirmation.
  Reopen when: the history stops showing when an entry was granted or renewed, for instance because the allowlist leaves version control.
- **Log groups are created explicitly, with a retention period** (Observability › At O1).
  Not brought to the Lambda functions CDK adds to the stacks for `autoDeleteObjects` and `crossRegionReferences`: they run only during a deploy, and they are CDK's own providers rather than functions the project writes (EWM-247, narrowed at promotion, 5 Dec 2026).
  Reopen when: the stacks gain a function the project writes, or CDK offers a setting for those providers' log retention.
- **Every screen has a light and a dark mode** (required from `A2`).
  Not brought to marketing-site: it is the Elemwave brand's public website and follows that brand's look, which is light only (Jose Diaz, 4 Dec 2026).
  Reopen when: the Elemwave brand adopts a dark look.
