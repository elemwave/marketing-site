# Development standards deviations

## Requirements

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
- **A test run fails when a test did not really run or checked nothing, and on the test runner's own warnings** (development standards, "Testing").
  Brought to marketing-site in part: the unit test run refuses a focused test and an assertion-free test, and the infrastructure test run refuses an assertion-free test. Not brought:
  - Failing a run on a to-do test.
  - Failing a run on a skip that gives no reason, beyond what the complexity lint's test rules already report.
  - Refusing a focused test in the infrastructure test run.
  - Failing the unit, infrastructure and browser test runs on the runner's own deprecations, notices and warnings.

  No such failure is recorded in the project's history; the site's unit tests are already held for focused, assertion-free and skipped tests by the complexity lint's test rules in `make shape-complexity`; and a deprecation that later becomes an error fails the full gate at the upgrade that brings it, where the person upgrading meets it (merit assessment adopted under `Skip clarifications`, EWM-232, 5 Dec 2026).
  Reopen when: a focused, to-do or skipped test, or an unread runner deprecation, is found to have let a defect through.
