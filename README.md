# Elemwave Website

Marketing website for Elemwave,
built with [Next.js](https://nextjs.org/) 16, React 19, TypeScript and Tailwind CSS 4.
The app lives in [`projects/marketing/`](./projects/marketing) and runs in Docker behind an nginx reverse proxy.

## Requirements

- [Docker](https://docs.docker.com/get-docker/) with the Compose plugin
- GNU Make

No local Node.js installation is needed;
all npm commands run inside the app container.

## First-time setup

1. Build the image, install dependencies and start the containers:

   ```sh
   make init
   ```

2. Open http://test.localhost.elemwave.com in your browser.

The dev server runs with hot reload;
changes under `projects/marketing/` are picked up automatically.

## Day-to-day commands

Run `make help` for the full list. The most useful targets:

| Command             | Description                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make up`           | Start containers (detached)                                                                                                                                                     |
| `make stop`         | Stop containers                                                                                                                                                                 |
| `make logs`         | Follow container logs (`c=app` for a single service)                                                                                                                            |
| `make bash`         | Open a shell in the app container                                                                                                                                               |
| `make install`      | Install dependencies (`npm ci`)                                                                                                                                                 |
| `make lint`         | Lint the app, `tools/`, `infra/` and the root `scripts/`, and fail on an unused package                                                                                         |
| `make format`       | Lay out the tree with the pinned Prettier, naming each file it changed                                                                                                          |
| `make format-check` | Check the tree's layout, changing nothing (what CI runs)                                                                                                                        |
| `make test`         | App and infrastructure tests                                                                                                                                                    |
| `make app-build`    | Static export of the app (`projects/marketing/out`); fails on any warning line, a warning being accepted only in `turbopack.ignoreIssue` in `projects/marketing/next.config.ts` |
| `make ci`           | The full verification gate (see [Verification](#verification))                                                                                                                  |
| `make cheap-tier`   | The gate's cheap tier alone, never a verdict (see [The full gate](#the-full-gate))                                                                                              |
| `make rm`           | Stop and remove containers and volumes                                                                                                                                          |

The stack publishes nginx on host port 80.
When that port is taken, choose another with `APP_HTTP_PORT`,
for example `make up APP_HTTP_PORT=8081`;
`make urls` reprints the address that follows from it.

## Verification

Every check runs inside a container as the invoking user,
so Docker with the Compose plugin and GNU Make are the only prerequisites.
Checks read the dependencies `make init` installs.
On a checkout that has not run it, prepare them first:

```sh
make ci-images deps deps-workspace
```

`make deps` reinstalls the app's dependencies when `package.json` or
`package-lock.json` changed since the last installation in the app's volume,
and says whether it installed or skipped.

Two separate installs exist. `make deps` refreshes the one in the app's
volume, which serves the running application and the checks that run inside
the app container (`make lint`, the app half of `make typecheck`).
`make deps-workspace` refreshes the one in the working tree
(`projects/marketing/node_modules` and `infra/node_modules`), which the checks
that run in the Node image with the repository mounted read:
the infrastructure half of `make typecheck`, `make test-app`,
`make test-infrastructure` and `make audit`. The `infra/` pass of `make lint`
reads both: its lint packages from the app's volume and the infrastructure's
types from `infra/node_modules`.
After a manifest or lock file change run both. Each skips and says so when its
install already matches, so running them every time is cheap.
A repository-level check run against an out-of-date working-tree install
fails before producing a result and names `make deps-workspace`.
Dependency installs run no package's install script: each workspace's `.npmrc`
sets `ignore-scripts=true`, and the release's browser install passes
`--ignore-scripts`.
The duplication detector is installed from the app workspace's lock file, so
`make shape-duplication` needs no network once dependencies are installed.

**On an Overboards worker the installs reuse the worker's shared package cache.**
The worker names its root in `OVERBOARDS_PACKAGE_CACHE_DIR` (`/workspace/.cache`).
Where it is set, every container that installs npm packages keeps npm's cache
in `<root>/elemwave-marketing-npm` instead of a cache thrown away with the
container: `make install`, `make deps`, `make deps-workspace` (and so
`make init` and the gate's install stages) and a red-run launcher's volume fill.
Every install passes `--prefer-offline`, so a package the cache holds is not
fetched again, and a warm master carries the cache to the next run.
`scripts/package-cache-dir.sh` decides once for each make command whether the
directory can be created and written.
A root that cannot be used is skipped with one line on standard error, and the
installs go on with their own throwaway cache: a cache is never worth a failed
run.
Contributors' machines and hosted CI name no root, so nothing changes there.

### Where CI runs

This repository is public.
The `ACTIONS_RUNNER_TARGET` repository variable chooses where CI's jobs run,
and it must stay `github-hosted` for as long as the repository is public.
While it is, no self-hosted runner may be registered on the repository,
nor be reachable from it through an organisation runner group that allows
public repositories.

The variable alone cannot keep a self-hosted runner safe.
A pull request, including one from a fork, runs its own copy of the workflow,
so it can ask for a self-hosted runner whatever the variable says.
A self-hosted runner reachable from a public repository would therefore run
code from outside contributors on a machine that keeps state between jobs.
`self-hosted` is still accepted by the runner selection
(`.github/actions/select-runner/action.yml`), for a repository made private
first.

**Each job holds only the token permissions its own steps use, and no checkout keeps the token.**
CI and Deploy grant nothing at workflow level (`permissions: {}`): each job
declares what its steps use, and only a job that assumes a cloud role holds
`id-token: write`.
Every `actions/checkout` sets `persist-credentials: false`, so no later step,
a third-party action or an install script included, can read the repository
token from the working copy.
No checkout is an exception: the only later step that uses git over the
network, Deploy's publication gate, fetches from a public repository.
`tools/ci-gate/tests/checkout-credentials.test.js` and
`tools/deploy-gate/tests/deploy-workflow.test.js` hold the workflows to this.

### Focused checks

| Command                                                | What it checks                                                                                                                                                                                                                                                                                                                                                                                             | Narrowing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make lint FILES="a.tsx b.tsx"`                        | ESLint over the app, its written limits included: 800 lines a file, tests apart, and a cognitive complexity of 15 a function, tests included. Findings already in the code are held in `projects/marketing/eslint-suppressions.json`; one it does not hold fails                                                                                                                                           | `FILES` narrows the app only and names paths relative to it: `scripts/…` names the app's own scripts, and a root script is `../../scripts/…`. An entry outside the app (`../…`) or naming `infra/…` is not handed to the app's lint, since `tools/`, `infra/` and the root `scripts/` are read whole on every run. The recipe expands `$(FILES)` unquoted, so a route-group path such as `app/(site)/(home)/page.tsx` is parsed as a subshell; run `docker compose run --rm app npm run lint -- 'app/(site)/(home)/page.tsx'` instead. Length and complexity are judged over the named files like any other rule; a held finding that no longer occurs is reported only by a run that reads its file |
| `make lint` (its `tools/` line alone)                  | ESLint over `tools/`, with Node-tooling rules, and the same length and complexity limits, against the area's own `eslint-suppressions.json`                                                                                                                                                                                                                                                                | None: run `docker compose run --rm -v app_node_modules:/node_modules:ro app npm run lint:tools` alone to repeat just that check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `make lint` (its `infra/` line alone)                  | ESLint over `infra/`, with the app's code rules and the promise rules, and the same length and complexity limits, against the area's own `eslint-suppressions.json`                                                                                                                                                                                                                                        | None: run `docker compose run --rm -v app_node_modules:/node_modules:ro -v "$PWD/infra:/infra:ro" app npm run lint:infra` alone to repeat just that check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `make lint` (its root `scripts/` line alone)           | ESLint over the root `scripts/`, with Node-tooling rules, and the same length and complexity limits, against the area's own `eslint-suppressions.json`                                                                                                                                                                                                                                                     | None: run `docker compose run --rm -v app_node_modules:/node_modules:ro -v "$PWD/scripts:/scripts:ro" app npm run lint:scripts` alone to repeat just that check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `make lint` (its knip lines alone)                     | knip's dependency checks: a package `projects/marketing/package.json` or `infra/package.json` declares and nothing references, or one imported undeclared; each workspace's excuses live in its own `knip.jsonc` (`projects/marketing/knip.jsonc`, `infra/knip.jsonc`), each with its reason, and one that matches nothing fails too                                                                       | None: knip reads a whole workspace; run the recipe's install guard and its two `knip` lines alone to repeat just that check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `make lint-suppressions`                               | Re-records every lint area's list of accepted findings (`eslint-suppressions.json` in the app, `tools/`, `infra/` and the root `scripts/`) with ESLint's own suppress and prune options: run it after deleting or renaming a file a list names, or after bumping `eslint-plugin-sonarjs`, and review its diff, since it also records every current finding of the held rules. The gate and CI never run it | None: every area is recorded whole, and `FILES` is not read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `make lint-shell FILES="a.sh b.sh"`                    | ShellCheck over every tracked shell script, run in the `tools` image                                                                                                                                                                                                                                                                                                                                       | `FILES` names scripts; a name holding a space is written in quotes, and the rest are skipped with a reason or left out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `make lint-workflows FILES=".github/workflows/ci.yml"` | actionlint over the workflows and their inline `run:` scripts, run in the `tools` image                                                                                                                                                                                                                                                                                                                    | `FILES` names workflow files directly under `.github/workflows/`; anything else is skipped with a reason or left out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `make lint-editorconfig FILES="a b"`                   | editorconfig-checker over every tracked file against `.editorconfig`, run in the `tools` image; binary files and the generated or vendored files `.editorconfig-checker.json` names, each with its reason, are left out, and the indentation width is not checked                                                                                                                                          | `FILES` names files, tracked or not; a name beginning with a dash is refused, and a name that is not a regular file is skipped with a reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `make format`                                          | Lays out the tree with the pinned Prettier, in place, naming each file it changed                                                                                                                                                                                                                                                                                                                          | None: one run over the whole tree; `.prettierignore` says what it leaves alone                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `make format-check`                                    | The tree's layout, as CI checks it, changing nothing                                                                                                                                                                                                                                                                                                                                                       | None: one run over the whole tree                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `make typecheck`                                       | TypeScript, app and infrastructure                                                                                                                                                                                                                                                                                                                                                                         | None: the compiler checks whole projects                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `make test-app`                                        | App and tooling tests; fails naming every untested product, site script, `tools/` or root script file, and holds the product code's coverage thresholds                                                                                                                                                                                                                                                    | None: coverage is measured over the whole suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `make test-infrastructure PATHS=test/x.test.ts`        | Infrastructure tests; the whole run (no `PATHS`) fails naming every untested `infra/` file                                                                                                                                                                                                                                                                                                                 | `PATHS` names test files; a narrowed run collects no coverage and names no untested file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `make shape-duplication`                               | Duplication against the per-area budgets                                                                                                                                                                                                                                                                                                                                                                   | None: duplication is measured across the tree. Marketing `*.test.*` and `*.spec.*` files are budgeted in their own `projects/marketing/test` area, apart from `projects/marketing`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `make audit`                                           | High and critical dependency advisories                                                                                                                                                                                                                                                                                                                                                                    | None: advisories apply to whole lockfiles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `make security-analysis`                               | Known insecure patterns in the TypeScript and JavaScript, tests included (Semgrep, the registry's `p/typescript` and `p/javascript`)                                                                                                                                                                                                                                                                       | None: the analyser reads every tracked file under `projects/marketing`, `infra`, `tools` and `scripts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `make app-build`                                       | The static export (`projects/marketing/out`); fails on any warning line the build prints, a warning being accepted only in `turbopack.ignoreIssue` in `projects/marketing/next.config.ts`                                                                                                                                                                                                                  | None                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `make e2e`                                             | Browser tests across the supported browsers                                                                                                                                                                                                                                                                                                                                                                | Run `make app-build` first                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `make e2e-update-visuals`                              | Approve an intended visual change by rewriting the visual baselines                                                                                                                                                                                                                                                                                                                                        | Run `make app-build` first; commit the changed images with the change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `make performance-budget`                              | The static export against the performance budget                                                                                                                                                                                                                                                                                                                                                           | Run `make app-build` first                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

A `FILES` or `PATHS` narrows only a check run directly: `make ci`, `make cheap-tier` and
`make ci-stage` run every stage over the whole tree, whatever either is set to on their
command line or in the environment.

`make test-app` is the coverage-gated whole suite and cannot name files.
A named app test file is run through the Compose `app` service, which
bind-mounts `projects/marketing/` and, read-only, the shared `config/`
directory that `projects/marketing/vitest.config.mjs` imports its coverage
thresholds from:

```sh
docker compose run --rm --no-deps app npm test -- path/to/file.test.tsx
```

`npm test` is `vitest run` and forwards the path. That run does not apply
the coverage gate.

The Makefile assigns `HOST_UID` and `HOST_GID` with `?=`, so a value inherited
from the calling shell's environment is respected: a worker whose own identity
is `0` runs `make typecheck` and `make e2e` as that identity with no extra
arguments. Only an unset variable falls back: to the user and group who ran
`sudo` when `make` runs under it (`SUDO_UID` and `SUDO_GID`, each on its own),
otherwise to the invoking user's uid and gid, so `sudo make …` leaves no
root-owned files in the checkout. The two repair steps that hand a root-owned
directory back to that user (`node-modules-ownership` and `deps-workspace`) are
the only containers that run as root, and they leave what they touch owned by
that user.

A checkout that an earlier `sudo make …` already left root-owned files in is not
repaired by this: reclaim it once with `sudo chown -R "$(id -u):$(id -g)" .`,
run from the checkout as the user who owns it.

**To narrow a browser run, repeat `make e2e`'s `docker run` with the test file and `--project`,
keeping its `-u $(HOST_UID):$(HOST_GID)`.**
A hand-written `-u "$(id -u):$(id -g)"` is not the identity the Makefile uses, and where the
checkout's files are owned by a remapped root the build's `out/` directory cannot be written.

### The full gate

`make ci` runs every check CI runs,
in three tiers declared once in `scripts/lib/ci-stages.sh`:

1. **prepare**: the Node image, the app image and the dependencies
   (the browser tests pull their own image when they first run, the shell
   analysis and the workflow lint build the `tools` image when they first run,
   and the security analysis pulls Semgrep's own image when it first runs),
   then, last, formatting: `make format` lays out the tree with the pinned
   Prettier, so every later stage reads it formatted;
2. **cheap**: lint (file length and complexity included), the shell analysis, the workflow lint,
   type-check, duplication, audit and security analysis, all in parallel;
3. **verify**: the app tests then the static export, the infrastructure tests beside them,
   then the browser tests and the performance budget, which read the export.

A tier starts only once the tier before it has passed,
and every failure in a tier is reported together
with the tail of each failed stage's log.
No argument, flag or environment variable leaves a tier out.
The gate prints where it keeps each stage's full log,
and under `--- Format passed` it prints each file the formatter changed,
or says that it changed none: layout alone never fails the gate.
Stages run with standard input closed,
so a stage that reads it cannot cut its lane short,
and a stage that records no result fails its tier rather than passing unnoticed.
Before installing, `deps-workspace` removes and recreates the app and
infrastructure dependency directories for the invoking user,
because Docker can create dependency directories as root
when containers mount the working tree on a fresh checkout.

`make ci-stages` lists the stages by the names the gate prints.
`make ci-stage STAGE="Lint"` re-runs one of them,
after the prepare tier and the stage's own dependency, in the gate's environment.
That is a diagnostic only, never a verification verdict:
only `make ci` answers whether a tree passes.
Because it runs the prepare tier, `make ci-stage` for a stage after that tier,
or for `Format` itself, formats the tree and names the files it changed,
and when formatting fails it shows the stage's whole log, as `make ci` does;
for an earlier prepare stage it stops at that stage and formats nothing.

**`make cheap-tier` is this project's cheap whole-project tier.**
It runs the prepare tier, then every stage `scripts/lib/ci-stages.sh` puts in
the cheap tier, in parallel, over the whole tree,
and reports every failure together, as `make ci` does for that tier.
Its prepare tier ends by formatting, so it also rewrites misformatted files
and names each one it changed.
It runs no test suite, builds no export, starts no service and drives no browser.
It reads the same declaration as `make ci`, so a stage added to the cheap tier joins both.
Its time bound is five minutes.
Measured on 5 December 2026 from CI's runs of the same make targets on
`staging` (the five runs up to `3befb38`), on fresh GitHub-hosted runners:
the preparation took 28 to 49 seconds and each cheap check 3 to 17 seconds,
so a run from cold takes about a minute and a half.
Those figures predate the `Format` stage, whose pass has not been measured yet,
and the `Editor conventions` stage, which has not run in CI yet:
the five-minute bound is measured again from CI's runs of `make format-check`
and `make lint-editorconfig`.
They also predate the `Security analysis` stage.
Its own lane, from cold with the analyser's image pulled, took 28 seconds
in one run of `make security-analysis` on an Overboards worker on 6 December 2026,
and the whole tier took 1 minute 18 seconds (77.6 seconds of wall time) in one run of `make cheap-tier`
on the same kind of worker that day, with the analyser's image absent from the daemon so the run pulled it,
the preparation and the nine cheap checks together, well inside the five-minute bound;
the CI-based figures are measured again once the stage has run on `staging`.
The bound is a documented expectation, not a time limit:
a slower run still reports its result, and the bound is measured again when the tier changes.
It is a quick look over the whole tree, never a verdict:
only `make ci` answers whether a tree passes.

**No check is left to CI alone.**
Every check CI runs, `make ci` runs, through the same make targets and containers,
except that CI checks the layout (`make format-check`) where the gate applies the formatter (`make format`),
and `tools/ci-gate/tests/ci-parity.test.js` keeps the two aligned, that pairing included.
The [Deploy](./.github/workflows/deploy.yml) workflow runs no check itself:
it publishes the export the CI `app` job already checked, rather than
building the site again, and keeps its own Node set-up only for
infrastructure synthesis
([`specs/decisions/publish-the-checked-export.md`](./specs/decisions/publish-the-checked-export.md)).

**Images.**
Official images come from `public.ecr.aws/docker/library`,
pinned to a major version, with Node on the major CI runs.
The browser tests use Playwright's own image,
pinned to the `@playwright/test` version:
Playwright publishes no official image,
and the browsers need the system libraries its image carries.
The security analysis uses Semgrep's own image, pinned to an exact version,
because the approved registry does not publish it.

**Visual regression.**
`projects/marketing/e2e/visual-regression.spec.ts` compares screenshots of the
header, the home and partnerships heroes, the page wrapper (short and tall
pages) and the shared section heading (light band, dark band, page title; the title,
its underline bar and the band around them, not the rest of the section)
against baselines in `e2e/visual-regression.spec.ts-snapshots/`.
It runs in desktop Chromium only, inside `make e2e`, so the gate fails on an
unapproved visual difference.
To approve an intended change, run `make app-build` then
`make e2e-update-visuals` and commit the updated images with the change;
never generate baselines outside the pinned image.
See `specs/decisions/visual-regression-baselines-in-the-browser-gate.md`.

### The convergence red run

Overboards' convergence runs a card's added or changed tests twice,
without the change and with it, in two copies of the tree that hold no Git history.
`.overboards/red-run.json` declares how each runner starts there.
The pipeline reads the copy on `staging`, never the card branch's,
so a change to it or to a launcher counts only once it is on `staging`
(Overboards' `guidance/reference/convergence.md`
§ Declaring runners in .overboards/red-run.json).

| Runner   | Launcher                  | What it runs                                                                                                                                                                                                                                     |
| -------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `vitest` | `scripts/red-run/npx.sh`  | `npx` in `projects/marketing`, in the Node image                                                                                                                                                                                                 |
| `jest`   | `scripts/red-run/npx.sh`  | `npx` in `infra`, in the Node image                                                                                                                                                                                                              |
| `node`   | `scripts/red-run/node.sh` | The gate tooling tests under `tools/`: the pipeline gives them to Node's runner, but they are Vitest's, so the launcher runs Vitest from `projects/marketing` and writes its results as Node's junit report (`scripts/red-run/vitest-junit.mjs`) |

Each launcher finds its tree from its own location
and mounts it at its own path in the `NODE_IMAGE` the Makefile pins,
so the base and the work each run their own files.
The pipeline links each package's `node_modules` from the agent's checkout,
as `deps-workspace` installs it, and the launcher mounts what the links point to.
Where the checkout holds only the empty mount point of the Compose volume,
the launcher installs a volume from the package's lock file instead,
which takes minutes the first time.
That fill uses the worker's shared package cache too, once it has checked
that its own identity can write it, and says in one line when it cannot.
Browser tests under `projects/marketing/e2e` are end-to-end: the red run never runs them.

## Architecture

- **app** — Next.js dev server (`npm run dev`) on port 3000, with `projects/marketing/` bind-mounted into the container and `node_modules` kept in a named volume.
- **nginx** — reverse proxy listening on port 80, serving `test.localhost.elemwave.com` and proxying to the app (including WebSocket upgrades for HMR).

The app declares that hostname in `allowedDevOrigins`
([`projects/marketing/next.config.ts`](./projects/marketing/next.config.ts))
so the Next.js dev server accepts requests proxied from it.

The [`Dockerfile`](./Dockerfile) provides the `base` target Compose uses for development.
There is no production image:
the site is a static export (`output: "export"`),
served from S3 behind CloudFront.

## Deployment

The site is published to two environments,
each from its own branch once [CI](./.github/workflows/ci.yml) passes there:

| Branch    | Environment | Address                        | Access                                              |
| --------- | ----------- | ------------------------------ | --------------------------------------------------- |
| `staging` | staging     | `https://staging.elemwave.com` | Shared basic auth credentials; excluded from search |
| `main`    | production  | `https://www.elemwave.com`     | Public; indexed by search engines                   |

CI's final job dispatches the
[Deploy](./.github/workflows/deploy.yml) workflow against the pushed branch
for the commit it verified.
Deploy publishes the static export the CI `app` job already checked —
retained as a build artefact — rather than building the site again on the
deploy runner; a missing or mismatched artefact fails the publication
closed.
A revision that fails CI is never published.
A publication keeps the fingerprinted scripts and styles of earlier releases, so a page left open across a release keeps working.
Every Deploy run is named by its reason, the revision and the environment:
CI gives the merged change's title as the reason, and a person running Deploy by hand must give one in `reason`, or the run stops at its first step.
`https://elemwave.com` is forwarded to `https://www.elemwave.com` by the domain registrar,
outside this repository.

The automatic publication to production never moves production back to an older revision:
on `main`, CI dispatches Deploy only while the commit it verified is still the newest commit of `main`,
and otherwise ends green with a notice naming both commits.
A person goes back on purpose by opening **Actions → Deploy → Run workflow** on `main`, naming the revision in `target_sha` and saying why in `reason`,
and also naming that revision's CI run in `source_run_id` when the revision is not among the 50 most recent successful push runs of `CI`,
because Deploy looks no further back than that and otherwise fails with "No checked run found".
A revision's checked export is kept for 7 days and is recreated by re-running that revision's CI run,
which for a revision that is no longer the newest of `main` publishes nothing by itself,
so Deploy is then run by hand as above;
start that re-run only when no newer `CI` run on `main` is in progress,
because a re-run joins that branch's concurrency group and cancels the run in progress.
A re-run executes the workflow file of its own commit, so the run of a revision from before `dispatch-deploy` gained this check
still dispatches Deploy for its own revision when re-run, and publishes it;
GitHub allows a re-run for 30 days, so for that long re-run such a run only when publishing that revision is the intention.

The AWS resources are defined with CDK in [`infra/`](./infra);
its [README](./infra/README.md) holds the one-off setup runbook.

## AI delivery board

Work on this project is queued and delivered on a Boards board of its own.
There is one board, so every run targets it; there is no target to choose.

| What     | Value                                                    |
| -------- | -------------------------------------------------------- |
| Board    | `https://boards.aircury.net/b/elemwave-marketing-dev-ai` |
| API base | `https://api.boards.aircury.net`                         |
| Token    | Environment variable `ELEMWAVE_MARKETING_DEV_AI_TOKEN`   |
| Cards    | Public keys `EWM-<number>`                               |

The board's **Backlog** column is the canonical backlog for known defects,
improvements and development-standards follow-up work.
New actionable findings are filed through the `overboards-add-card` skill,
which checks the board before creating a duplicate.
This board is the delivery queue, not the place to report a problem with the
site: that is the support board named under
[Support and availability](#support-and-availability).

**Overboards** — the delivery pipeline, which lives in its own repository,
[`aircury/overboards`](https://github.com/aircury/overboards) —
works the board one card and one stage per run,
from **Discovery** through to **Merged to staging**,
pausing at **QA**, where a person tries the change before the pipeline resumes.
Everything shared between those stages — the pipeline columns, blocking a card
while a stage holds it, escalation, declining a card, time logging and the
artefacts each stage attaches — is defined once in that repository.
What follows is only what the pipeline reads from this project.

The shared agent skills, the `overboards-*` helpers among them, mount at
`.agents/skills` as a submodule tracking `aircury/shared-agent-skills`.
Bring them up to date with `git submodule update --remote .agents/skills`
and commit the pointer change like any other change.

### Branches

The staging branch is `staging` and the integration branch is `integration`.
Each card is implemented on `ai/<card public key>`, cut from `integration`,
and combined back there, ungated; the Integrated stage gates the combined
work in full and lands exactly what it gated on `staging`, so the staging
deployment described under [Deployment](#deployment) is where finished cards
first run.
When the remote carries no `staging`, the first stage that needs it creates it
from `main`; that is a resting state, not a fault.
After a card lands, the merge stage maintains the single release pull request
from `staging` to `main`.
`CI` never starts on a pull request: run it on a branch with
`gh workflow run ci.yml --ref <branch>`, or **Actions → CI → Run workflow** on
the branch. The release pull request's head is `staging`'s head, whose push run
is expected to supply its `CI` result; when the release pull request shows
none, run `CI` by hand on `staging`. Publication judges only the push run that
checked a revision, so a manual run on a commit that `staging` or `main` holds
neither delays that commit's publication nor decides whether it is published.

### What the pipeline reads from this project

| What a stage asks for           | This project's answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The governing standards         | [`FRAMEWORK.md`](./FRAMEWORK.md), with project rules in [`FRAMEWORK.local.md`](./FRAMEWORK.local.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| The full verification gate      | `make ci` from the repository root. Every check must pass, not only the changed layer's. `make ci-stages` lists its stages; `make ci-stage STAGE="…"` re-runs one as a diagnostic, never a verdict                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The landing CI                  | `CI` ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) is this project's full verification on `main`: every push to `main` runs it, with no path filter, and its jobs run every stage `make ci` runs, checking the layout where the gate applies the formatter, as `tools/ci-gate/tests/ci-parity.test.js` holds it to. Production deployment starts only after `CI` has passed on `main`: the `dispatch-deploy` job of `main`'s `CI` run needs `CI` to have succeeded before it dispatches [Deploy](./.github/workflows/deploy.yml), which no push starts and which refuses a revision that has no successful `CI` check |
| The cheap whole-project tier    | `make cheap-tier` from the repository root, with a time bound of five minutes: the prepare tier, then every stage `scripts/lib/ci-stages.sh` puts in the cheap tier, over the whole tree, as [The full gate](#the-full-gate) describes. It runs no test suite and is not a verdict; only `make ci` is                                                                                                                                                                                                                                                                                                                              |
| Targeted checks                 | The focused checks under [Verification](#verification): `make format-check`, `make lint FILES="…"`, `make lint-shell FILES="…"`, `make lint-workflows FILES="…"`, `make lint-editorconfig FILES="…"`, `make typecheck`, `make test-app`, `make test-infrastructure PATHS=…`, `make shape-duplication`, `make audit`, `make security-analysis`, and `make e2e` or `make performance-budget` after `make app-build`                                                                                                                                                                                                                  |
| Where a systemic lesson lands   | `FRAMEWORK.local.md`, inside the section already covering the topic                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| How the red run starts tests    | `.overboards/red-run.json` and `scripts/red-run/`, as [The convergence red run](#the-convergence-red-run) describes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Card commit subjects            | `[EWM-<number>] type(scope): description` on every commit, save the two record-keeping subjects `FRAMEWORK.local.md § Card commit subjects` names, as that section states                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| The canonical behaviour record  | `specs/features/`, alongside `specs/decisions/` (one consolidated record per decision, edited in place) and `specs/ui/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Where the pipeline itself lives | The [`aircury/overboards`](https://github.com/aircury/overboards) repository, not this one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**The gate is judged by its own exit status.**
Piping its output reports the pipe's status instead, which turns a red gate
green. Redirect to a log and record make's status:
`make ci > gate.log 2>&1; echo "GATE_EXIT=$?" >> gate.log`.

**`FRAMEWORK.md` is framework-managed and is never edited by a stage.**
A lesson about this repository goes to `FRAMEWORK.local.md`.

### The token

The token is operator configuration, not application configuration:
export it in the environment the agent runs in.
Nothing in the site or the infrastructure reads it,
so it never belongs in an `.env` file and is never committed.
This repository is public and GitHub's push protection is not known to catch
this token: see [The repository is public](#the-repository-is-public).

It is a Boards API token scoped to this one board,
issued from **Manage tokens** by somebody with contributor or administrator
authority on it, using the **Unattended contributor** shortcut.
What that shortcut grants is stated once, in Overboards'
`reference/target-and-board.md` § Board operations, and is not repeated here.
`overboards-doctor` reads the issued token's capabilities against that grant
and checks the board's shape.

A token grants no more than its issuer holds on the board at the moment of the
request, so removing or demoting that person stops every write with nothing
revoked. Its expiry is terminal and nothing warns beforehand:
keep the expiry in a diary and issue a replacement before it lapses.

### Registration

The project maintainer registers this project with the Overboards runner;
this repository records what that registration says, not the registration itself.
An explicit value is decided for this project.
An inherited one takes the runner's documented default.

| Fact                         | Value                                        | Source                                                                                                                                                                                                         |
| ---------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository                   | `git@github.com:elemwave/marketing-site.git` | Explicit                                                                                                                                                                                                       |
| API base                     | `https://api.boards.aircury.net`             | Explicit                                                                                                                                                                                                       |
| Board slug                   | `elemwave-marketing-dev-ai`                  | Explicit                                                                                                                                                                                                       |
| Board token variable         | `ELEMWAVE_MARKETING_DEV_AI_TOKEN`            | Explicit                                                                                                                                                                                                       |
| Merge token variable         | `BOARDS_GH_TOKEN`                            | Explicit. The runner's shared GitHub token: its grant must include write access to this repository and to `aircury/shared-agent-skills`, and every registration reusing it receives its whole repository grant |
| Staging branch               | `staging`                                    | Explicit                                                                                                                                                                                                       |
| Integration branch           | `integration`                                | Inherited. The runner's default                                                                                                                                                                                |
| Autonomous scheduling        | `true`                                       | Explicit                                                                                                                                                                                                       |
| Application stack            | `true`                                       | Explicit. `make init` prepares it                                                                                                                                                                              |
| Stages                       | The runner's shared standard declaration     | Inherited. The nineteen-column pipeline                                                                                                                                                                        |
| Coding agent                 | The runner's default                         | Inherited until the maintainer chooses one at registration                                                                                                                                                     |
| Verification stack           | `false`                                      | Explicit. The gate prepares no environment ahead of time, and there is no `make warm-gate`                                                                                                                     |
| Card continuity              | `false`                                      | Inherited                                                                                                                                                                                                      |
| Worker environment variables | None                                         | Explicit                                                                                                                                                                                                       |

## Project structure

```
projects/
  marketing/ Next.js app (pages, components, styles)
infra/       AWS CDK definitions for the staging and production environments, and their lint configuration
docker/      nginx configuration
specs/       Living specifications and style guide
docs/        Framework capability docs and the project's supporting notes
tools/       The CI, audit and deploy gates, the inline-script hashing helper and their lint configuration
scripts/     Gate runners, the duplication check, their shared library, their lint configuration and list of accepted findings
config/      Recorded coverage thresholds, audit allowlist and security headers
.overboards/ The delivery pipeline's settings for this project (red-run launchers, and conflicts.json, the conflicts it settles by itself)
```

## Support and availability

No availability target is guaranteed for this site.
There are no defined maintenance windows, and availability is not measured.

Report a problem with this project on the
[Elemwave Web Marketing board](https://boards.aircury.net/b/elemwave-web-marketing).
No response time is guaranteed.

## The repository is public

`elemwave/marketing-site` is a public repository.
Every branch pushed to it, the `ai/*` card branches included, can be read by
anybody the moment it is pushed, with its whole history,
and so can every workflow log and every workflow artefact.
There is no private period in which a mistake can be caught.

GitHub's secret scanning and push protection are switched on for it:
GitHub scans every push for the credential kinds it knows and refuses a push
that holds most of them; for the rest it raises an alert only after the push,
when the credential can already be read. It also raises an alert for a
credential already in the repository.
The development standards ask for a secret scan in CI from `S1`; this site takes
push protection in its place, because for most kinds it refuses the push before
the credential can be read, which a scan in CI after the push cannot do.

**A refused push is fixed, never bypassed.**
Take the credential out of the commit and replace the credential with a newly
issued one. A refused push inside a pipeline run is that run's failure to fix,
like any other.

**A credential that reaches the repository is disclosed.**
Revoke it first, whatever is done to the history afterwards:
rewriting the history does not take back what was already readable.

**The scan is a net, not a licence.**
GitHub knows only some credential kinds, and does not refuse every one it knows.
Two this project holds are not covered:
the board token ([The token](#the-token)), whose format GitHub has not been
checked to recognise, and the staging basic-auth username and password
([`infra/README.md`](./infra/README.md)), which follow no known pattern.
The token is covered once GitHub is confirmed to recognise its format, or the
project adds its own scanning pattern for it, and the staging credentials once
they follow a pattern GitHub recognises, or the project adds one for them.

## Contributing

This repository follows the Aircury engineering framework —
read [FRAMEWORK.md](./FRAMEWORK.md) before making changes.
Canonical behaviour specs live in `specs/features/`.

<!-- development-standards:begin -->

## Development standards

This project is assessed against
[Aircury's development standards](https://curipedia.aircury.net/development-standards)
as a static public site: a public marketing site for Elemwave.

Commitment: `R3 D2 C2 E2 L2 Y2 S2 O1 P2 U1 T1 A2`

Not applicable:

- `I` — the site exposes no HTTP API.
  It is a static export, and booking is handed to Calendly's own popup modal
  ([`specs/decisions/calendly-popup-modal-booking-dialog.md`](./specs/decisions/calendly-popup-modal-booking-dialog.md)).
- `B` — the project retains no data of its own.
  The site is not rebuilt at deployment: Deploy republishes the export CI
  already checked, the staging bucket is republished each time (keeping
  earlier releases' fingerprinted files), and scheduling data is held by
  Calendly.

Assessed on 2026-12-06 — see
[docs/development-standards-assessment.md](./docs/development-standards-assessment.md).
Deviations:
[docs/development-standards-deviations.md](./docs/development-standards-deviations.md).
Overboards convergence plan:
[docs/overboards-convergence-plan.md](./docs/overboards-convergence-plan.md).

<!-- development-standards:end -->
