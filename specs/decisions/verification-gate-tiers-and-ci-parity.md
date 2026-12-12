# Run the verification gate in tiers from one stage declaration, and hold CI to it

## Context

The full gate was `make ci`,
a list of make prerequisites that ran one after another.
It finished no cheap check before starting expensive work,
stopped at the first failure,
could not list its stages or re-run one,
and every check that needed dependencies installed them again.

Continuous integration ran the same checks by a different route:
`actions/setup-node` and `npm` directly,
with only the browser tests in a container.
The two agreed only by convention,
and CI did not run on pushes to `main`.
The local stack pulled its base images from Docker Hub
and published nginx on a fixed host port.

The Overboards pipeline works this repository unattended,
and its readiness assessment requires a gate that runs its cheap checks first and together,
exposes named stages with a diagnostic re-run,
offers no way past the cheap checks,
runs without a host language toolchain,
and is matched by CI.

## Decision

- **One declaration.**
  `scripts/lib/ci-stages.sh` lists every gate stage once:
  its name, tier, lane, make target, any dependency
  and, for a stage that fixes the tree, its check form.
  `make ci` runs it, `make ci-stages` lists it,
  `make ci-stage STAGE="…"` runs one entry of it,
  `make cheap-tier` runs its prepare and cheap tiers,
  and `tools/ci-gate/tests/ci-parity.test.js` holds CI to it.
  The cheap tier's newest stage, `Editor conventions`, joined through this one
  line and a step of the CI job that already runs the static checks,
  like every stage before it.
- **Three tiers, lanes in parallel.**
  `prepare` makes the images and dependencies available
  and then, last, formats the tree, so every later stage reads it formatted,
  `cheap` runs every check needing no service, build or test suite
  (lint, the shell analysis and the workflow lint among them),
  and `verify` runs the suites, the static export and what reads the export.
  A tier starts only once the one before it has passed.
  Stages that write the same artefacts share a lane and run in order;
  the app tests and the static export do,
  because both write under `projects/marketing`.
  The browser tests and the performance budget wait for the export,
  then run in parallel.
- **Every failure in a tier is reported together**,
  with the tail of each failed stage's log,
  and no argument, flag or environment variable leaves a tier out.
- **Silence is never a pass.**
  Each stage runs with standard input closed,
  because `docker compose run` reads it by default
  and would otherwise swallow the stage list its lane is reading,
  ending the lane early.
  A stage that records no result fails its tier with a `NOT RECORDED` line.
- **One stage on its own is a diagnostic, never a verdict.**
  `make ci-stage` runs the prepare tier, the stage's dependency and the stage,
  and says so when it starts.
- **The cheap tier on its own is a quick look, never a verdict.**
  `make cheap-tier` runs the prepare tier, then the cheap tier,
  and stops there, reporting every failure of a tier together as the gate does.
  It is the project's cheap whole-project tier, which the README names
  with its measured time bound,
  because the development standards ask for one command that finds
  whole-tree defects in minutes, without the suites, the export or a browser.
  `make ci` keeps its one path, with no way to leave a tier out.
- **POSIX `sh`.**
  The runner needs no language toolchain on the host,
  and runs inside the Node image where the tooling tests run.
- **Installs belong to the prepare tier.**
  `deps` fills the Compose volume and `deps-workspace` the working tree;
  no check target installs anything into the working tree or a dependency volume,
  so parallel checks never write the same `node_modules`.
  `make init` runs both, so focused checks work straight after it.
  `deps-workspace` first removes and recreates both dependency directories
  for the invoking user,
  because Docker can create dependency directories on the host as root
  when containers mount the working tree on a fresh checkout.
  The Playwright image is not pulled in the prepare tier:
  `make e2e` pulls it on first use,
  so jobs that never run a browser do not download it.
  The tools image is not built in the prepare tier either:
  `make lint-shell`, `make lint-workflows` and `make lint-editorconfig`
  build it on first use,
  installing ShellCheck, actionlint and editorconfig-checker into image layers,
  so jobs that never run them do not pay for it.
  All three tools are held to recorded versions
  in the `tools` stage of the root `Dockerfile`:
  ShellCheck and actionlint as exact Alpine packages,
  and editorconfig-checker as a release fetched from its release download
  address and verified by the SHA-256 recorded for each architecture,
  because Alpine 3.25 packages it a major version behind.
  Nor is Semgrep's image pulled in the prepare tier:
  `make security-analysis` pulls it on first use.
- **CI calls the same make targets**,
  on pushes to `staging` and `main` and when started by hand on a branch;
  CI never starts on a pull request.
  It calls them the same way,
  except that a stage which fixes the tree locally declares the check
  CI runs in its place:
  the gate's `Format` stage runs `make format`, which rewrites files and
  names each one, and CI's `Format` job runs its check form,
  `make format-check`, which writes nothing and fails naming each
  unformatted file.
  The parity test holds that pairing.
  Each job prepares as the prepare tier does.
  The job graph expresses real data dependencies, not the tiers:
  a job waits only on the jobs that can change its verdict,
  so the cheap and verify jobs wait for `runner-target` alone and run in parallel,
  while `CI` waits for every job,
  so a failing cheap job or format check still fails the verdict and stops the deployment.
  The local gate keeps its tiers (`make ci`, `scripts/lib/ci-stages.sh`).
  The formatter itself, its version, options and the one ignore file are recorded in
  [Format the code with one pinned Prettier and one ignore file](/specs/decisions/code-formatting-with-prettier.md).
  `deploy.yml` keeps its own Node set-up, but only for infrastructure
  synthesis: it does not rebuild the site, publishing instead the export
  the CI `app` job already checked, as
  [Publish the export CI already checked, not a second build](/specs/decisions/publish-the-checked-export.md) records.
- **Images come from `public.ecr.aws/docker/library`**,
  pinned to a major version, with Node on the major CI runs.
  Playwright publishes no official image,
  so its own image stays, pinned to the `@playwright/test` version,
  because the browsers need its system libraries.
  The approved registry does not publish Semgrep,
  so the security analysis uses Semgrep's own image,
  pinned to an exact version in the `Makefile`'s `SEMGREP_IMAGE`,
  as the second exception.
  `tools/ci-gate/tests/image-provenance.test.js` enforces all three.
- **The duplication detector is held at its exact version.**
  `jscpd` is a development dependency of `projects/marketing`, declared at
  one exact version and locked in that workspace's lock file, and it moves
  only together with `make shape-duplication-update` in the same change.
- **A refused pull is retried, not read as a verdict.**
  `public.ecr.aws` rate-limits anonymous pulls by source IP,
  and each job starts its pull within the same second of the others,
  so a refusal describes the moment rather than the change under test.
  `scripts/lib/tool-image.sh` retries five times,
  doubling the delay to a cap and adding jitter,
  which widens the window to roughly half a minute
  and pulls concurrent jobs out of step with each other.
  It reports the registry's own reason for every failed attempt,
  because a gate that prints only that a pull failed
  cannot tell a rate limit from a moved tag.
  `tools/ci-gate/tests/tool-image.test.js` holds both properties.
  That retry covers the images the prepare tier pulls.
  The base of the tools image is pulled by its build with no retry:
  a refusal there makes the check report that it could not run,
  never a verdict, and a rerun resumes from the build cache.
  The same build downloads editorconfig-checker from `github.com`,
  a second network source with three attempts of its own;
  a download that still fails fails the build, naming the checker,
  with the same outcome.
- **CI pulls as an identified client.**
  CI's eight check jobs authenticate to Amazon ECR Public with the
  `github-ci-ecr-public-pull` OIDC role before pulling, so they acquire
  images under identified-client quota rather than the anonymous one
  that refuses a client once it is exceeded;
  the retry above stays as the cover for a refusal that still arrives.
  Each job holds that role for 15 minutes at most
  and logs Docker out of the registry as its last step,
  so no credential outlives the job that used it.
  A local run stays anonymous and unauthenticated: the login happens
  only in the CI workflow, never inside `make ci-images` itself, so
  that target stays one implementation for both paths.
  `tools/ci-gate/tests/ci-images-authentication.test.js` enforces the
  CI side.
- **The local stack's host port is chosen by whoever starts it.**
  nginx publishes on `APP_HTTP_PORT`, default `80`,
  and `make urls` prints the address that follows from it,
  so two stacks on one machine need not contend for a port.
  The gate itself publishes no port.
- **A browser test that passes only on its retry fails the run.**
  `make e2e` sets `CI`, under which `projects/marketing/playwright.config.ts`
  retries a failed test once, and `failOnFlakyTests: true` fails the run
  when a test needed that retry; the report marks the test flaky.
  The development standards turn automatic retries off,
  because a retry turns a test that fails at random into one nobody looks at;
  the single retry is kept because it is what tells a test that fails
  always from one that fails sometimes, which `retries: 0` would lose.
  A run without `CI` retries nothing, so nothing changes there.
  A test found flaky is filed as a defect, never skipped, loosened
  or given a longer limit to make the run pass.
  `tools/ci-gate/tests/browser-retries.test.js` holds the setting,
  the single retry and `make e2e`'s `CI`.
- **Trade-offs accepted.**
  CI jobs build the app image and pull tool images
  instead of using the npm cache, which costs time on every run.
  A runner without Docker and Compose cannot run the checks.
  A declared stage waits for its dependency's recorded result,
  so a dependency must sit earlier in the same tier;
  the declaration tests enforce that.

## Consequences

- CI jobs build the app image and pull tool images instead of using the npm cache, which costs time on every run. This is reopened when building and pulling the images takes longer, in a CI run, than the checks they serve.
- A runner without Docker and Compose cannot run the checks. This is reopened when the project needs a runner without Docker and Compose.
- A declared stage must have its dependency earlier in the same tier; the declaration tests enforce it.
- Adding or changing a gate stage means editing `scripts/lib/ci-stages.sh`, and `tools/ci-gate/tests/ci-parity.test.js` keeps CI in line with it.
- No argument, flag or environment variable leaves a tier out, and one stage on its own is a diagnostic, never a verdict.
- `make cheap-tier`, and `make ci-stage` for a stage after the `prepare` tier or for `Format` itself, run the whole `prepare` tier, so they format the tree and name the files they changed as `make ci` does; they stay diagnostics, never verdicts. `make ci-stage` for an earlier prepare-tier stage stops at that stage, as before, and does not format.
- CI's eight check jobs depend on the `github-ci-ecr-public-pull` OIDC role for identified pulls, and a refused pull is retried, not read as a failure; a refused pull of the tools image's base is not retried, and makes the shell analysis, the workflow lint or the editor conventions check report that it could not run, as does a download of editorconfig-checker from `github.com` that the build's three attempts do not complete. This is reopened when the role is rebuilt, or a change to it by another repository that shares it breaks this repository's CI.
- Images are pinned to a major version, and `tools/ci-gate/tests/image-provenance.test.js` enforces the pins. A pin is reopened when its major version reaches the end of its support.
- A change that moves `jscpd`'s version re-records every duplication budget in the same change, because a different detector version measures the same tree differently.
