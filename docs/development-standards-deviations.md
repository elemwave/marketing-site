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
- **Dependencies and images are cached across jobs rather than reinstalled in each one** (Continuous integration › Workflows).
  Not brought to `CI`: each check job installs and pulls inside containers (`make ci-images deps deps-workspace`), and on `staging`'s CI run 47544327693 (revision `41a6470`) that step, "Prepare images and dependencies", took 28 s to 43 s per job, about 80 s of a run of about 14 minutes, because the jobs run in parallel (decided when card EWM-235 was promoted, 5 Dec 2026).
  Reopen when: that step takes more than a minute in a job, or CI time is raised as a problem. Start then from the npm cache-directory mount the installs gained with EWM-224 (`OVERBOARDS_PACKAGE_CACHE_DIR`).
