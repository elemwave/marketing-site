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
- **Each third-party version has a single source, covered by automated dependency updates** (repository requirement, "Supply chain › Dependencies").
  Not brought to Node: its major is written in four places, `Makefile` `NODE_IMAGE`, the `Dockerfile`'s stage `base`, the default image of `scripts/check-duplication-budgets.sh` and `.github/workflows/deploy.yml` `env.NODE_VERSION`, and they stay. `tools/ci-gate/tests/image-provenance.test.js` fails when any Node image names a major other than the one the workflow runs, so they cannot drift apart at merge, and updates come from the board's recurring dependency card rather than an automated update tool (decided at promotion, 5 Dec 2026).
  Reopen when: the project adopts an automated update tool that reads one version file, or a Node move needs a copy beyond these four.
