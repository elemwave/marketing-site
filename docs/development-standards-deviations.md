# Development standards deviations

Each entry names what the site does not follow, why, and the condition that reopens it.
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

- **Documentation links are not checked in CI** (required from `D2`: CI checks that every relative link in the README, `docs/` and `specs/` resolves, with decision records, specifications and skills cited as links and root paths written from `/`).
  Proposed, awaiting Jose Diaz's confirmation.
  The repository tracks 50 Markdown files, and the README, `docs/` and `specs/` hold 42 relative inline links, both measured at `8f17f36ee1ca71148a8e26d35459ee785ec1d6db`.
  A scan on 30 Nov 2026, recorded on card EWM-217, found only the references that card corrects.
  Reopen when: a dangling reference is found again after EWM-217 has landed.
- **The agent guidance has no size budget checked in CI** (required from `D2` in a project worked by agents).
  Proposed, awaiting Jose Diaz's confirmation.
  `FRAMEWORK.local.md` is 163 lines, measured at `8f17f36ee1ca71148a8e26d35459ee785ec1d6db`.
  Reopen when: `FRAMEWORK.local.md` passes 300 lines.
- **No glossary of the product's own terms** (required from `D2` in a project worked by agents: a glossary at the repository root that the agent guidance points to).
  Proposed, awaiting Jose Diaz's confirmation.
  The repository has no glossary. The site keeps no domain model of its own: its terms are those of its published copy, and its specifications describe pages and their publication.
  Reopen when: a card finds one concept named two ways across the code, the specifications or the cards.
- **A newer staging publication cancels the one in progress** (required from `Y2`: deployments to one environment run one at a time, and no run cancels one in progress).
  Proposed, awaiting Jose Diaz's confirmation.
  [Publish production from `main` on the staging design](../specs/decisions/production-on-s3-and-cloudfront.md) keeps it: "Staging runs still cancel a superseded run; production runs queue, so an upload is never cut off halfway."
  Reopen when: a cancelled staging publication leaves staging serving a partly published site.
- **One deployment role serves both environments** (required by "Supply chain": each environment's deployment assumes its own role, and the production role trusts only the production branch).
  Proposed, awaiting Jose Diaz's confirmation.
  [Publish production from `main` on the staging design](../specs/decisions/production-on-s3-and-cloudfront.md) keeps it: a separate production role "was considered and rejected by the maintainer in favour of one role to administer", and review of what lands on `staging` is what guards the production bucket.
  Reopen when: what lands on `staging` can reach it without review, as long as EWM-20 leaves `staging` unprotected.
- **Images are pinned to a major version** (required by "Supply chain": third-party tools and images are pinned to an exact version).
  Proposed, awaiting Jose Diaz's confirmation.
  [Run the verification gate in tiers from one stage declaration, and hold CI to it](../specs/decisions/verification-gate-tiers-and-ci-parity.md) pins images "to a major version, with Node on the major CI runs", and `tools/ci-gate/tests/image-provenance.test.js` enforces that. The record gives no further reason.
  Reopen when: a new minor or patch release of an image breaks the gate or a release with no change in the repository.
- **No lockfile linter** (required by "Supply chain": a stock lockfile linter, pinned to an exact version, holds every source to the expected registry over HTTPS with integrity).
  Proposed, awaiting Jose Diaz's confirmation.
  Jose Diaz decided against a lockfile-lint stage on card EWM-205 (30 Nov 2026), because both lockfiles hold only `registry.npmjs.org` entries with `sha512` integrity, so a stage would guard a clean state.
  Reopen when: either lockfile holds an entry from another registry, over plain HTTP, or without an integrity hash.
- **Every screen has a light and a dark mode** (required from `A2`).
  Not brought to marketing-site: it is the Elemwave brand's public website and follows that brand's look, which is light only (Jose Diaz, 4 Dec 2026).
  Reopen when: not recorded.
- **The linter rejects a non-null assertion (`!`)** (TypeScript rule).
  Brought to product code only: the app's lint rejects one in `app/`, `components/` and `lib/`, and its unit tests and browser specs may still assert a value non-null (Jose Diaz, 30 Nov 2026).
  Reopen when: not recorded.
- **CI runners follow the selected target and are prepared for persistent runners** (repository requirement, "Continuous integration › Runners").
  Not brought to marketing-site while the repository is public:
  - Deploy reading `ACTIONS_RUNNER_TARGET` through `.github/actions/select-runner`, and offering the GitHub-hosted checkbox on `workflow_dispatch`.
  - `dispatch-deploy` and `record-unpublished` in `ci.yml` following the selected target.
  - Preparation for persistent runners: cleaning the workspace before checkout, Compose projects named per job and their volumes removed.
  - The ECR Public login without the AWS CLI on the runner, in a Docker configuration of the job's own, with an anonymous pull and a warning when no identity token can be had.

  The repository is public, so every job runs on GitHub-hosted runners, which are fresh for every job; each job pinned to them says why beside its `runs-on` (Jose Diaz, at promotion, 5 Dec 2026).
  Reopen when: the repository becomes private, or it may otherwise select the internal runners.
- **The release job's browser install is not a frozen install** (required by "Supply chain": every CI and release install is the frozen install).
  Decided: Jose Diaz moved EWM-249 to Won't do on 5 Dec 2026.
  The step "Install the live-publication browser" in `.github/workflows/deploy.yml` reads the `playwright` version from `projects/marketing/package-lock.json` and installs that version only. Its one dependency, `playwright-core`, is pinned in that lockfile to the same exact version and has no dependencies of its own, and npm does not let a published version's contents change, so nothing can float into the release job. Meeting the rule to the letter would run the whole site tree's install in the job that holds the deployment role, or add a second lockfile to keep equal to the site's on every Playwright bump.
  Reopen when: a Playwright release whose `playwright` or `playwright-core` declares a ranged dependency.
