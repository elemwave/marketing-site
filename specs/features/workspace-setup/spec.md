# Workspace Setup

How a fresh checkout prepares the local application stack and the
repository-level dependency trees used by verification.

### Requirement: Development previews accept their interactive host

The development application SHALL allow the local development host and
Overboards preview hosts to load the client resources needed for interaction.

#### Scenario: An Overboards preview loads the development application

- **WHEN** a preview is opened at an `*.overboards.aircury.net` host without
  an origin override
- **THEN** the application's client resources load
- **AND** its interactive controls respond to user input

### Requirement: Dependency preparation owns stale container-created directories

The workspace dependency preparation command SHALL replace the app and
infrastructure dependency directories with directories writable by the
invoking user before installing dependencies.

#### Scenario: Container-created dependency directories already exist

- **WHEN** dependency preparation runs after a container has created app
  or infrastructure dependency directories
- **THEN** those dependency directories are removed and recreated for
  the invoking user before dependency installation starts
- **AND** the dependency installation does not leave those dependency
  directories owned by root

#### Scenario: Dependency preparation runs repeatedly

- **WHEN** dependency preparation runs more than once in the same
  checkout
- **THEN** each run completes from the dependency directories left by
  the previous run
- **AND** the app and infrastructure dependency directories remain
  writable by the invoking user

### Requirement: Containers that mount the working tree run as the person who started make

A `make` command SHALL run every container that mounts the working tree as the
user and group the caller exported in `HOST_UID` and `HOST_GID`. Each one the
caller did not export SHALL be the one `sudo` names as its invoker when `make`
runs under `sudo`, and otherwise the invoking user's own.

The only containers that run as root are the two repair steps whose purpose is
to hand a root-owned directory back to that user (`node-modules-ownership` and
`deps-workspace`): they run as root to change the owner, and what they leave
behind belongs to `HOST_UID` and `HOST_GID`.

#### Scenario: make runs under sudo

- **WHEN** a user who is not root runs a `make` command under `sudo` without
  exporting `HOST_UID` or `HOST_GID`
- **THEN** its containers run as that user and group, not as root
- **AND** the files they create in the working tree belong to that user

#### Scenario: make runs without sudo

- **WHEN** a `make` command runs without `sudo` and without `HOST_UID` or
  `HOST_GID` exported
- **THEN** its containers run as the invoking user's own user and group

#### Scenario: The caller exports the identity

- **WHEN** a `make` command runs with `HOST_UID` and `HOST_GID` exported,
  under `sudo` or not
- **THEN** its containers run as the exported user and group

### Requirement: App dependency preparation follows the declared dependencies

The app dependency preparation command SHALL install the app's declared
dependencies whenever the installed set is not known to match them, and SHALL
skip installation only when it is, reporting which it did.

#### Scenario: A dependency was added after the environment was initialised

- **WHEN** dependency preparation runs against an environment initialised
  before the declared dependencies changed
- **THEN** the declared dependencies are installed
- **AND** the output states that installation ran

#### Scenario: The declared dependencies have not changed

- **WHEN** dependency preparation runs again after a successful installation
  and neither the dependency manifest nor its lock file has changed
- **THEN** no installation takes place
- **AND** the output states that installation was skipped

#### Scenario: The installation has unknown provenance

- **WHEN** dependency preparation runs against an installation that holds
  dependencies but carries no record of the declared dependencies it was made
  from
- **THEN** the declared dependencies are installed

#### Scenario: An installation fails

- **WHEN** an installation fails
- **THEN** no record is left that the installed set is current
- **AND** the next run installs again

### Requirement: Workspace dependency preparation follows the declared dependencies

The repository-level checks read the dependencies installed in the working
tree, separately from the install that serves the running application. The
workspace dependency preparation command SHALL install a workspace's declared
dependencies whenever its installed set is not known to match them, and SHALL
leave a workspace alone when it is, reporting which it did for each. The app
and the infrastructure workspaces SHALL be judged independently.

#### Scenario: The declared dependencies have not changed

- **WHEN** workspace dependency preparation runs again after a successful
  installation and no manifest or lock file has changed
- **THEN** no installation takes place
- **AND** the output states that installation was skipped

#### Scenario: A lock file changed after the workspace was installed

- **WHEN** workspace dependency preparation runs after a manifest or lock file
  changed
- **THEN** the affected workspace is installed again
- **AND** the output states that installation ran

### Requirement: Dependency installs reuse the worker's shared package cache

On an Overboards worker that offers a shared package cache, every dependency
installation the project runs SHALL keep the packages it downloads in a place
of the project's own within that cache, and SHALL take a package the cache
already holds from there instead of downloading it again. That covers the
application and workspace installations and the volume a convergence red run
fills. Whether the cache can be used SHALL be decided before installing, by
trying to create and write the project's place in it. A cache that cannot be
used SHALL be reported once and skipped, and SHALL never make an installation
fail. Where no cache is offered, every installation SHALL keep nothing it
downloads once it ends. A package or release the tools image installs when that
image is built is not a dependency installation in this sense: the image
build's own layer cache keeps it.

#### Scenario: A worker offers a cache that can be used

- **WHEN** an installation runs on a worker whose cache can be written
- **THEN** every package it downloads is kept in the project's place in that
  cache
- **AND** nothing of the cache is written inside the checkout

#### Scenario: A second installation finds every package in the cache

- **WHEN** dependencies the cache already holds are installed again into an
  empty installation, with the package registry unreachable
- **THEN** the installation succeeds from the cache alone

#### Scenario: No cache is offered

- **WHEN** no shared package cache is offered
- **THEN** every installation keeps nothing it downloads once it ends
- **AND** nothing about a shared cache is reported

#### Scenario: A cache that cannot be used

- **WHEN** the offered cache cannot be created or written, or stopped being
  writable since an earlier command used it
- **THEN** one message names the cache and says it is not used, at most once
  for each command however many installations it runs
- **AND** every installation runs without the shared cache and succeeds as it
  would have if none had been offered

#### Scenario: A red run fills a fresh dependency volume

- **WHEN** a convergence red run fills a fresh dependency volume on a worker
  whose cache can be used
- **THEN** the volume is filled from the shared cache
- **AND** where the identity that fills the volume cannot write the cache, one
  message says so and the volume is filled without it

### Requirement: Repository-level checks refuse a stale workspace install

Each repository-level check that reads a workspace install, namely the
infrastructure type-check, the infrastructure lint, the app tests with coverage,
the infrastructure tests, the dependency audit, the duplication check and the
formatter's apply and check commands (`make format` and `make format-check`), SHALL refuse to run when the workspace it reads
is not known to match its declared dependencies. It SHALL fail before
producing a result, name the out-of-date workspace and the command that
refreshes it, and change nothing in the working tree. Checks that run inside
the application container are unaffected.

#### Scenario: Only the application install was refreshed

- **WHEN** a lock file changed and only the application-serving install was
  refreshed
- **THEN** each affected check exits with a failure before producing a result
- **AND** the message names the out-of-date workspace and `make deps-workspace`

#### Scenario: The workspace install was refreshed

- **WHEN** the workspace install has been refreshed
- **THEN** the same checks run without refusing

#### Scenario: The install has unknown provenance

- **WHEN** a workspace holds dependencies but carries no record of the declared
  dependencies it was made from
- **THEN** the checks that read it refuse to run

#### Scenario: One workspace is stale

- **WHEN** one workspace is current and the other is not
- **THEN** only the out-of-date workspace is named

#### Scenario: The duplication check meets a stale app install

- **WHEN** the duplication check runs in any of its modes and the app
  workspace's install is not known to match its declared dependencies
- **THEN** it exits as unusable tooling before measuring anything
- **AND** the message names `projects/marketing` and `make deps-workspace`

#### Scenario: The formatter meets a stale app install

- **WHEN** `make format` or `make format-check` runs and the app workspace's
  install, which holds the formatter, is not known to match its declared
  dependencies
- **THEN** it exits with a failure before formatting or checking any file
- **AND** the message names `projects/marketing` and `make deps-workspace`

#### Scenario: The full verification gate runs

- **WHEN** the full gate runs
- **THEN** it refreshes both installs first, so the refusal adds no step and no
  failure

### Requirement: The duplication check measures with a detector installed from a lock file

The duplication check SHALL run the detector the app workspace's lock file
installs, at the exact version that workspace declares, in the same container
image and with the repository mounted read-only. It SHALL fetch nothing from a
package registry and SHALL run with no network access, so its result depends
on the tree alone. The detector's version moves only together with
re-recording the duplication budgets in the same change.

#### Scenario: The check runs with the workspace installed

- **WHEN** the workspace dependencies are installed and current and the
  duplication check runs in its check, report or update mode
- **THEN** it measures with the installed detector, with no network access
- **AND** it fetches nothing from a package registry

#### Scenario: The detector's version is read

- **WHEN** the app workspace's declared development dependencies are read
- **THEN** the detector appears at one exact version with no range
- **AND** the app workspace's lock file records it and its whole dependency
  tree

#### Scenario: An unchanged tree is measured the same each time

- **WHEN** the check runs again on a tree that has not changed
- **THEN** every area's reported figure is the one it reported the first time

#### Scenario: Two checks run at once

- **WHEN** two duplication checks run at once against the same tree
- **THEN** both read the installed detector read-only and report the same
  figures

#### Scenario: The detector fails to run

- **WHEN** the installed detector starts but fails or writes no report
- **THEN** the check exits as unusable tooling and shows the detector's output

### Requirement: Dependency installs run no package's install script

Every install of the app and the infrastructure workspaces' dependencies, and
the release job's install of the browser automation library for its
live-publication check, SHALL run no package's install script. A locked package
that proves to need its script SHALL be built by name where its install runs,
and every other package's script SHALL stay withheld.

#### Scenario: An app workspace install runs

- **WHEN** the app workspace's dependencies are installed, by the application
  container's preparation, the workspace preparation, the isolated test runs or
  a direct clean install in that directory
- **THEN** no package's install script runs

#### Scenario: An infrastructure workspace install runs

- **WHEN** the infrastructure workspace's dependencies are installed, including
  the clean install in the release job
- **THEN** no package's install script runs

#### Scenario: The release installs the live-publication browser

- **WHEN** the release job installs the browser automation library before it
  takes the cloud role
- **THEN** that install runs no package's install script
- **AND** the browser itself is installed by the step's explicit browser
  install

#### Scenario: A package that declares an install script is added later

- **WHEN** a dependency update adds or updates a package that declares an
  install script
- **THEN** installing it runs no script

#### Scenario: A locked package needs its install script

- **WHEN** a locked package proves to need its install script to work
- **THEN** that one package is built by name where its install runs
- **AND** every other package's script stays withheld

### Requirement: Every external workflow action is named by a commit

Every continuous integration and release workflow SHALL name each action that
lives outside the repository by its full forty-character commit, with the full
release version (`vX.Y.Z`) that commit belongs to as a trailing comment on the
same line. An action held inside the repository SHALL be referred to by its
path.

#### Scenario: A workflow refers to an external action

- **WHEN** a workflow step uses an action that lives outside the repository
- **THEN** the reference names a full commit, not a tag or a branch
- **AND** the same line names the release that commit belongs to

#### Scenario: A workflow refers to the repository's own action

- **WHEN** a workflow step uses an action held inside the repository
- **THEN** the reference is its path

#### Scenario: An external action is updated

- **WHEN** a dependency update moves an external action to a newer release
- **THEN** the commit and its trailing release comment move together in the
  same change

### Requirement: Workflow jobs hold only the token permissions they use, and no checkout keeps the token

Every continuous integration and release workflow SHALL grant no token
permission at workflow level, and each of its jobs SHALL declare the
permissions its own steps use. Every repository checkout SHALL leave no
repository token in the working copy, unless a later step in its job needs that
token and the checkout is named, with the reason, beside the step and in the
README's verification section.

#### Scenario: A job is added to a workflow

- **WHEN** a job is added to a workflow without its own permissions
- **THEN** it holds no token permission, the identity token included

#### Scenario: A step runs after a checkout

- **WHEN** any step, a third-party action or an install script included, runs
  after a checkout in the same job
- **THEN** it finds no repository token stored in the working copy

#### Scenario: Deploy verifies a revision after its checkout

- **WHEN** Deploy's publication gate fetches the branch and the named revision
  after a checkout that kept no token
- **THEN** the fetches succeed, because the repository is public

### Requirement: Continuous integration starts on a push to staging or main, or by hand, and never on a pull request

The `CI` workflow SHALL start on a push to `staging` or `main`, and when a
person starts it by hand on a branch (`gh workflow run ci.yml --ref <branch>`,
or Actions › CI › Run workflow on the branch), asking for nothing but the
branch. It SHALL NOT start on any pull-request event, and no workflow of the
repository SHALL declare a pull-request trigger. A run started by hand SHALL
run every check job against the branch's head commit, and SHALL dispatch no
deployment and record no unpublished revision. The workflow's concurrency
group SHALL be made of the workflow, the branch and the event, with the run in
progress cancelled, so another workflow on the same branch never shares it.

#### Scenario: A pull request is opened, pushed to or closed

- **WHEN** a pull request, draft or not, from this repository or a fork, is
  opened, reopened, pushed to, marked ready for review, returned to draft,
  labelled or closed
- **THEN** no CI run starts

#### Scenario: A person runs CI by hand on a branch

- **WHEN** a person starts `CI` by hand on a branch
- **THEN** every check job runs against the branch's head commit, and `CI`
  passes only when every one of them passed
- **AND** no deployment is dispatched and no unpublished revision is recorded

#### Scenario: A push to a trusted branch

- **WHEN** a commit is pushed to `staging` or `main`
- **THEN** every check job runs and a passing revision is dispatched for
  deployment as before

#### Scenario: A push to another branch

- **WHEN** a commit is pushed to a branch other than `staging` or `main`
- **THEN** no CI run starts

#### Scenario: A newer manual run on the same branch

- **WHEN** a person starts `CI` by hand on a branch while an earlier manual run
  on that branch is in progress
- **THEN** the earlier run is cancelled and the newer one runs

#### Scenario: A manual run beside a push run on the same branch

- **WHEN** `CI` is started by hand on `staging` or `main` while that branch's
  push run is in progress
- **THEN** neither run cancels the other

#### Scenario: A manual run on a commit a trusted branch holds

- **WHEN** `CI` is run by hand on a commit that `staging` or `main` also holds
- **THEN** publication of the commit neither waits for that run nor judges its
  result, because publication judges only the run that a push to the branch
  started

### Requirement: Every job of the checks and publication workflows stops at a stated time limit

Every job of the `CI` workflow and of the `Deploy` workflow SHALL name a time
limit, and SHALL be stopped once it has run that long. The coordinating jobs
SHALL stop after 5 minutes, the cheap checks and the infrastructure tests after
15, the app job after 50 and the publication job after 35. A check job stopped
at its limit SHALL count as a check that did not pass.

#### Scenario: Every job names a time limit

- **WHEN** either workflow is read
- **THEN** every one of its jobs names a time limit

#### Scenario: A coordinating job runs past its limit

- **WHEN** `Require runner target`, `CI`, `Dispatch deployment` or
  `Record an unpublished revision` has been running for 5 minutes
- **THEN** it is stopped

#### Scenario: A cheap check or the infrastructure tests run past their limit

- **WHEN** `Lint`, `Format`, `Type-check`, `Shape`, `Audit`,
  `Security analysis` or `Infrastructure tests` has been running for 15 minutes
- **THEN** it is stopped

#### Scenario: The app job or the publication runs past its limit

- **WHEN** the app job has been running for 50 minutes, or the publication job
  for 35 minutes
- **THEN** it is stopped

#### Scenario: A check job is stopped at its limit on a trusted branch

- **WHEN** a check job is stopped at its limit on a push to `staging` or `main`
- **THEN** it is a check that did not pass, so that revision is not published
- **AND** the publication's run history records it as not published

### Requirement: The dependency audit judges every installed dependency

The dependency audit SHALL judge every dependency a workspace installs,
development tooling included, and SHALL fail on any high or critical advisory
not covered by a current exception recorded with a reason and an expiry.
Development tooling runs on developer and CI machines, so it is not left out.
An exception SHALL run at most one month from the day it is written or
renewed, so the audit SHALL refuse an exception whose expiry is more than one
calendar month after the day it runs: the same day of the following month, or
that month's last day where it has no such day.

#### Scenario: An advisory reaches only development tooling

- **WHEN** a high or critical advisory affects a package installed only as a
  development dependency, and no exception covers it
- **THEN** the audit fails
- **AND** the output names the package and the advisory

#### Scenario: A current exception covers the advisory

- **WHEN** the same advisory is covered by an exception whose expiry has not
  passed
- **THEN** the audit passes

#### Scenario: An exception no longer applies

- **WHEN** an exception has expired, or matches no advisory the audit reports
- **THEN** the audit fails and names the exception

#### Scenario: An exception expires more than a month ahead

- **WHEN** an exception's expiry is later than one calendar month after the
  day the audit runs
- **THEN** the audit fails and names the exception and the one-month rule
- **AND** an exception expiring exactly one calendar month after that day,
  such as 28 February for an audit run on 31 January, is accepted

#### Scenario: A recorded advisory is below the blocking threshold

- **WHEN** an advisory below the high severity threshold is covered by a
  current exception
- **THEN** the exception is recognised as matching the reported advisory
- **AND** the audit continues to fail if that exception expires or the
  advisory disappears
- **AND** an advisory below the threshold without an exception does not
  become a blocking finding

#### Scenario: The audit tool answers without a report

- **WHEN** the audit tool answers with anything other than a report the audit
  can read, such as the error it gives when it cannot reach the advisory
  service
- **THEN** the audit fails, saying it could not run and that nothing was
  audited
- **AND** the output shows what the audit tool said, and says in plain words
  when the advisory service could not be reached
- **AND** the output names no recorded exception and gives no advice about
  removing or extending one

### Requirement: The security analysis fails on a known insecure pattern in the project's own code

The `Security analysis` stage SHALL run a maintained static security analyser,
pinned to an exact version, with the registry's maintained TypeScript and
JavaScript rule sets as the registry publishes them on the day it runs, over
every tracked `.ts`, `.tsx`, `.js`, `.mjs` and `.cjs` file under
`projects/marketing`, `infra`, `tools` and `scripts`, tests included. The
project's own ignore list replaces the analyser's default one and leaves out
only dependencies and generated output the repository does not track, and the
repository keeps no copy of the rules. The stage's make target SHALL run the
analyser directly, with error-on-finding, strict mode and verbose output on,
and with no script of the project's own in between: the stage's verdict is the
analyser's own exit status and its message is the analyser's own output. It
reads the tree without running it and leaves nothing behind, so a second run
gives the same verdict.

#### Scenario: A finding in application code

- **WHEN** a tracked application file holds a pattern one of the rule sets
  reports, and no suppression of that rule covers it
- **THEN** the stage fails
- **AND** the analyser's output names the rule and the file, with the line

#### Scenario: A finding in a test file

- **WHEN** the same pattern is in a tracked test file, a browser test under
  `e2e`, or a test fixture
- **THEN** the stage fails as it does for application code

#### Scenario: A suppressed finding

- **WHEN** a finding's line carries the analyser's inline suppression of
  exactly that one rule, with its reason beside it
- **THEN** that finding does not fail the stage
- **AND** a finding of any other rule on the same line still does

#### Scenario: The registry cannot be reached

- **WHEN** the registry cannot be reached or does not return the rule sets
- **THEN** the stage fails on the analyser's own non-zero status, showing its
  own message saying why, and never reports a pass

#### Scenario: A tracked file cannot be parsed

- **WHEN** the analyser cannot parse a tracked file it reads
- **THEN** strict mode fails the stage, and the analyser's verbose output names
  the file, even where its closing summary reads as a completed scan
- **AND** a file holding none of the text any rule needs is not parsed at all,
  because no rule could match it, so it passes whether it parses or not

#### Scenario: Nothing is found

- **WHEN** the analyser reports no finding
- **THEN** the stage passes, and its log holds the analyser's own summary
  reporting none

### Requirement: The lint pass also covers the repository's own tooling

`make lint` SHALL check every JavaScript source and test file under
`tools/` against rules suited to plain Node.js tooling, as well as
`projects/marketing` under that project's own, web-framework-specific
rules. It SHALL hold `tools/` to the same written length and complexity
limits as the app, its tests apart from the length limit, against the list of
accepted findings `tools/eslint-suppressions.json`.

#### Scenario: A file under tools/ violates a rule

- **WHEN** the lint pass runs and a file under `tools/` violates a rule
- **THEN** the lint pass fails
- **AND** the output names the offending file and problem

#### Scenario: tools/ holds no violation

- **WHEN** the lint pass runs against `tools/` as it currently stands
- **THEN** it reports no problem for `tools/`

#### Scenario: tools/ holds only its own config

- **WHEN** the lint pass runs and `tools/` holds only the lint pass's own
  configuration
- **THEN** the lint pass exits successfully and reports no problem

### Requirement: The repository's shell scripts and workflows pass static analysis in the cheap tier

Every tracked shell script SHALL pass the shell analysis (`make lint-shell`,
ShellCheck at its default severity, following sourced files), and every
workflow under `.github/workflows/` SHALL pass the workflow lint
(`make lint-workflows`, actionlint, which also hands each inline `run:`
script to ShellCheck). Both SHALL run as stages of the full gate's cheap tier
and in CI's lint job. A shell script is a tracked file whose name ends in
`.sh` or whose first line is a `#!` line naming `sh`, `bash`, `dash` or `ksh`,
found from the tracked files when the check runs. A check that cannot run
SHALL fail with a status of its own (2), say that nothing was verified, and
never pass. A deliberate exception SHALL be one inline
`# shellcheck disable=SCnnnn` directive naming the one rule, directly above
the line it excuses, with its reason beside it on the same line, and never an
exception for a whole file or the repository: the shell analysis SHALL read no
`.shellcheckrc`, so no rc file can excuse a rule, as actionlint's own
ShellCheck run reads none. A finding of actionlint's own
SHALL be fixed in the workflow, not excused: the workflow lint SHALL read no
actionlint configuration file from the tree, so no `.github/actionlint.yaml`
or `.yml` can ignore a finding. Both tools run in the tools
image, held to recorded versions; they, and the editor conventions checker the
image also holds, are installed when the image is built and kept by the build's
layer cache, which the shared package cache requirement does not govern.

#### Scenario: A shell script or workflow holds a finding

- **WHEN** either check runs and a file it reads holds a finding
- **THEN** it exits 1
- **AND** the output names the file, the line and the rule, and says how a
  deliberate exception is written

#### Scenario: A clean tree

- **WHEN** either check runs over the tree as it stands
- **THEN** it exits 0 and says how many files it checked

#### Scenario: A check that could not run

- **WHEN** the tools image cannot be built or started, the tool errors, or the
  tracked files cannot be listed
- **THEN** the check exits 2 and says that nothing was verified
- **AND** the cheap tier fails

#### Scenario: An excused finding

- **WHEN** a shell finding carries a `# shellcheck disable=SCnnnn` directive
  naming its rule directly above the line, with its reason beside it
- **THEN** the check does not report that finding

#### Scenario: A rule switched off in an rc file

- **WHEN** a `.shellcheckrc` in the repository disables a rule and a script
  breaks that rule
- **THEN** the shell analysis still reports it and exits 1

#### Scenario: A finding ignored in an actionlint configuration file

- **WHEN** an actionlint configuration file in `.github/` ignores a rule and a
  workflow breaks that rule
- **THEN** the workflow lint still reports it and exits 1

#### Scenario: A narrowed full gate

- **WHEN** the full gate, the cheap tier or one gate stage is run with a
  `FILES` on the command line, and reaches the shell analysis or the workflow
  lint
- **THEN** that stage reads every tracked script or workflow, as when no
  `FILES` is given, because only a `make lint-shell` or `make lint-workflows`
  started directly takes `FILES` to narrow

#### Scenario: A CHECK_FILES given to the gate

- **WHEN** the full gate, the cheap tier or one gate stage is run with a
  `CHECK_FILES` on its command line or in the environment, and reaches the
  shell analysis or the workflow lint
- **THEN** that stage reads every tracked script or workflow, as when no
  `CHECK_FILES` is given

### Requirement: Every tracked file honours the repository's editor conventions, checked in the cheap tier

The repository SHALL state its editor conventions in one root `.editorconfig`:
UTF-8, line-feed endings, a final newline, no trailing whitespace and
indentation by spaces two wide for every file, with tabs for the `Makefile`
and `.gitmodules`, four spaces for shell scripts, and trailing whitespace kept
in Markdown, each departure with its reason beside it. It SHALL state no
maximum line length and SHALL agree with the formatter, which reports the same
with and without it. Every tracked regular file, symbolic links aside, SHALL
pass the editor conventions check (`make lint-editorconfig`,
editorconfig-checker with `.editorconfig-checker.json`), found from the tracked
files when the check runs; it SHALL run as a stage of the full gate's cheap
tier and in CI's lint job. The checker SHALL be held to one exact version,
fetched as a release when the tools image is built and verified against the
SHA-256 recorded for the build machine's architecture; a failed download after
three attempts, a checksum that differs or another installed version SHALL fail
the build, naming the checker, and the check itself SHALL fetch nothing. The
check is absolute: no baseline, inline suppression or exception for a single
file exists. Only generated or vendored files SHALL be left out, each named in
the checker's configuration with its reason, and binary files are not read. The
checker's own built-in exclusions SHALL be off, so that no other file is left
out.
The indentation width SHALL NOT be checked, with the measured reason in that
configuration. A check that cannot run SHALL exit 2, say that nothing was
verified, and never pass.

#### Scenario: A tree that honours the conventions

- **WHEN** the check runs over the tree as it stands
- **THEN** it exits 0 and says how many files it handed to the checker, which
  leaves out the files named in its configuration and the binary files, and
  does not say how many it read

#### Scenario: A file that breaks a convention

- **WHEN** the check runs and a file it reads has trailing whitespace outside
  Markdown, no final newline, a carriage-return line ending, or the other
  indentation style than the one stated for it
- **THEN** it exits 1, the output names the file, the line where the checker
  gives one, and the convention broken
- **AND** it says that a generated or vendored file is answered by a named
  exclusion with its reason, never by a suppression

#### Scenario: A check that could not run

- **WHEN** the tools image cannot be built or started, the checker errors or
  refuses its configuration (a status 1 without its `N errors found` verdict
  line among them), the tracked files cannot be listed, or no file is left to
  check
- **THEN** the check exits 2 and says that nothing was verified
- **AND** the cheap tier fails

#### Scenario: An excluded file

- **WHEN** a file the checker's configuration names as generated or vendored,
  such as an `eslint-suppressions.json` ESLint wrote without a final newline,
  breaks a convention
- **THEN** the check does not report it

#### Scenario: An indentation width not checked

- **WHEN** a file indents with the stated style but another width
- **THEN** the check does not report it

#### Scenario: A narrowed full gate

- **WHEN** the full gate, the cheap tier or one gate stage is run with a
  `FILES` or `CHECK_FILES` on its command line or in the environment, and
  reaches the editor conventions check
- **THEN** that stage reads every tracked file, because only a
  `make lint-editorconfig` started directly takes `FILES` to narrow, each name
  taken as typed

#### Scenario: A path beginning with a dash

- **WHEN** a file named to the check begins with a dash
- **THEN** the check exits 2 without checking anything and says the name would
  be read as an option

### Requirement: The lint pass reads source, not what the browser tests leave behind

`make lint` SHALL NOT read the report and results `make e2e` leaves in
`projects/marketing`, and SHALL read every source file of
`projects/marketing`.

#### Scenario: Lint after the browser tests

- **WHEN** `make e2e` has left its report and results in `projects/marketing`
  and the tree is otherwise unchanged
- **THEN** `make lint` reports no problem in either and passes as it does on a
  fresh checkout

#### Scenario: Source stays covered

- **WHEN** the lint pass runs
- **THEN** it reads every app source, test and configuration file

### Requirement: The lint pass and the type check hold the app's code rules

`make lint` SHALL fail on any finding over the app, warnings included, whether
it reads the whole app or only the files `FILES` names. It SHALL reject an
explicit `any` and a type-only import without its `type` marker anywhere it
reads the app, and a non-null assertion in `app/`, `components/` and `lib/`,
test files excepted. `make typecheck` SHALL check the app under `strict`,
`noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`,
`noUnusedLocals`, `noUnusedParameters` and `noUncheckedSideEffectImports`.

#### Scenario: Product code asserts a value non-null

- **WHEN** a file under `app/`, `components/` or `lib/` that is not a test file
  holds a non-null assertion
- **THEN** the lint pass fails, naming the file and the rule

#### Scenario: A test asserts a value non-null

- **WHEN** a unit test or browser spec holds a non-null assertion
- **THEN** the lint pass reports no problem for it

#### Scenario: A type is imported without its marker

- **WHEN** an import the app uses only as a type lacks its `type` marker
- **THEN** the lint pass fails, naming the file and the rule

#### Scenario: A suppression suppresses nothing

- **WHEN** a lint-suppression comment suppresses no finding
- **THEN** the lint pass fails on the error the linter reports for it

#### Scenario: A narrowed lint names a file the lint does not read

- **WHEN** `FILES` names a file the lint ignores or has no configuration for,
  such as `app/globals.css`, beside files it does read
- **THEN** the lint pass reports no warning for the unread file, and still fails
  on any finding in the files it reads

#### Scenario: A parameter is left unused

- **WHEN** an app function declares a parameter it never reads and whose name
  does not begin with `_`
- **THEN** the type check fails, naming the file and the parameter

#### Scenario: The development server is running

- **WHEN** the type check runs while the development server has generated its
  own route validator for its own use
- **THEN** that generated file is not checked, and the type check reads the
  route validator the build generates instead

### Requirement: The lint pass covers the infrastructure code and the gate's own scripts

`make lint` SHALL read every TypeScript and JavaScript source and test file
under `infra/` and every JavaScript file under the root `scripts/`, and SHALL
fail on any finding there, warnings included. Under `infra/` it SHALL hold the
app's code rules: no explicit `any`, no type-only import without its `type`
marker, and no non-null assertion outside `infra/test/`. The infrastructure's
JavaScript and the root scripts SHALL be read under rules for the runtime each
runs in. Both areas SHALL be read whole on every run: `FILES` narrows the app
only, stays relative to the app, and an entry that leaves the app or names
`infra/…` is not handed to the app's lint. The lint SHALL read no synthesis
output, coverage report, dependency or browser-test output. Both areas SHALL be
held to the same written length and complexity limits as the app, their tests
apart from the length limit, against each area's own list of accepted findings.

#### Scenario: A file under infra/ or the root scripts breaks a rule

- **WHEN** the lint pass runs and a file under `infra/` holds an explicit
  `any`, a type-only import without its marker, a non-null assertion outside
  `infra/test/`, or cannot be parsed, or a root script breaks a plain Node.js
  tooling rule or cannot be parsed
- **THEN** the lint pass fails, naming the file and the rule or the parse error
- **AND** with no such finding, it reports no problem for either area, the same
  on a second run and after a synthesis or a test run

#### Scenario: A narrowed lint names an infrastructure file or a root script

- **WHEN** `make lint` runs with `FILES` naming an app file beside
  `../../infra/index.ts` or a root script spelt `../../scripts/…`
- **THEN** the app's lint reads only the app file, and the infrastructure and
  the root scripts are still read in full
- **AND** when no entry is left for the app's lint, it reads the whole app

### Requirement: The lint pass rejects a promise nobody awaits or handles

In the app and under `infra/`, `make lint` SHALL fail on a promise that is
neither awaited, returned, given a rejection handler nor marked with `void` as
deliberately discarded, and on an async function passed where a callback
returning nothing is expected, in product code and tests alike. These rules
read the project's type information; a file the type configuration does not
cover, and the plain JavaScript of `tools/` and the root `scripts/`, are read
by every other rule and never fail for want of type information.

#### Scenario: A promise is left unawaited

- **WHEN** a file of the app, a unit test, a browser spec or a TypeScript file
  under `infra/` starts a promise nobody awaits or handles, or passes an async
  function as a callback returning nothing
- **THEN** the lint pass fails, naming the file and the rule
- **AND** a promise that is awaited, returned, caught or discarded with `void`
  raises nothing

### Requirement: Every inline suppression gives its reason

In every area `make lint` reads (the app, `tools/`, `infra/` and the root
`scripts/`), an inline suppression comment of any form SHALL give its reason in
the comment itself, after `--`, and a suppression that suppresses nothing
SHALL fail the lint. A reason written in a separate comment does not count.
A comment that closes a suppression (`eslint-enable`) or declares a global or
an environment (`global`, `globals`, `exported`, `eslint-env`) suppresses
nothing and owes no reason.
First findings of the lint's rules are fixed, or kept in ESLint's own recorded
list of accepted findings, never silenced inline.

#### Scenario: A suppression gives no reason or silences nothing

- **WHEN** a file in any linted area holds an `eslint-disable` comment naming a
  rule and no reason in the same comment, or one that silences no finding
- **THEN** the lint pass fails, naming the file
- **AND** a suppression that names its rule and gives its reason after `--`
  raises nothing and still silences the rule
- **AND** a comment that closes a suppression or declares a global, with no
  reason, raises nothing

### Requirement: The lint pass holds every file to a written length limit, tests apart

`make lint` SHALL fail on a JavaScript or TypeScript file longer than 800 lines,
counting every line, in each area it reads: the app, `tools/`, `infra/` and the
root `scripts/`. The limit SHALL be a number written in each area's lint
configuration. Unit tests, browser specs and their helpers and fixtures SHALL
NOT be held to it. Because it is an ordinary lint rule, a narrowed
`make lint FILES="…"` SHALL judge it over the app files it names.

#### Scenario: A source file grows past the limit

- **WHEN** the lint pass reads a source file of 801 lines in any of the four
  areas, and the area's list of accepted findings does not hold it
- **THEN** the lint pass fails, naming the file, the length rule and the limit
  of 800
- **AND** a file of 800 lines raises no length finding

#### Scenario: A test file is longer than the limit

- **WHEN** a unit test, browser spec, test helper or test fixture is longer than
  800 lines
- **THEN** the lint pass raises no length finding for it

### Requirement: The lint pass holds every function to a written complexity limit, tests included

`make lint` SHALL fail on a function whose cognitive complexity is above 15, in
source and test files alike, in each area it reads: the app, `tools/`, `infra/`
and the root `scripts/`, with the same measure and the same limit in each,
written in each area's lint configuration. In the app it SHALL also apply every
other rule the complexity rule set recommends, its rules against a test with no
assertion and a skipped test included, except to the planted runner-refusal
fixtures, which the ordinary rules still read. A narrowed
`make lint FILES="…"` SHALL judge them over the app files it names.

#### Scenario: A function grows past the limit

- **WHEN** the lint pass reads a function scoring 16 in a source file or a test
  in any of the four areas, and the area's list of accepted findings does not
  hold it
- **THEN** the lint pass fails, naming the file, the function's line, the
  complexity rule and the limit of 15
- **AND** a function scoring 15 raises no complexity finding

#### Scenario: A narrowed lint names an app file over a limit

- **WHEN** `make lint FILES="…"` names an app file over the length or the
  complexity limit
- **THEN** the lint pass fails for it, as for any other lint finding
- **AND** `infra/`, `tools/` and the root `scripts/` are still read whole

### Requirement: Findings already in the code are held in the linter's own list of accepted findings, under a dated plan to clear it

Each lint area SHALL keep its findings of the length rule, the complexity rule
and, in the app, the rest of the complexity rule set, already in the code, in
ESLint's own list of accepted findings, `eslint-suppressions.json` beside its
configuration, which every lint invocation names. A finding the list does not
hold, or a count above the held one, SHALL fail the lint. A held finding that
no longer occurs SHALL fail a lint that reads its file, with ESLint's own
message, and `make lint` SHALL then name `make lint-suppressions`. A missing or
malformed list SHALL fail the lint. `make lint` reads every area before it
fails. Only `make lint-suppressions` SHALL write the lists: it re-records every
area whole, never from `FILES`, gives the same lists when run twice over an
unchanged tree, writes an area with nothing to hold as an empty list, and exits
non-zero naming the area when one cannot be recorded. The gate and CI SHALL
never write a list. The code-shape decision record SHALL state what the lists
hold, the plan to reduce them to zero and its target date.

#### Scenario: A change adds a finding the list does not hold

- **WHEN** a change adds a length or complexity finding, or another finding of
  the complexity rule set in the app, or raises a file's count above the held
  one
- **THEN** the lint pass fails, naming the file and the rule

#### Scenario: A held finding is fixed

- **WHEN** the lint pass reads a file whose held finding no longer occurs
- **THEN** the lint pass fails, saying the list holds suppressions that do not
  occur anymore, and `make lint` names `make lint-suppressions`
- **AND** an entry for a file the lint no longer reads stays until the next
  re-recording removes it

#### Scenario: The list is missing or malformed

- **WHEN** an area's list is missing or cannot be read
- **THEN** that area's lint fails rather than passing with nothing held

#### Scenario: The lists are re-recorded

- **WHEN** a person runs `make lint-suppressions`
- **THEN** every area's list holds the present findings of the rules it may
  hold, and no finding of any other rule
- **AND** running it again over an unchanged tree changes no list

### Requirement: The cheap tier runs on its own

`make cheap-tier` SHALL run the gate's preparation, then every stage the
gate's one stage declaration places in the cheap tier, in parallel over the
whole tree, and no stage of the verify tier: no test suite, no static export,
no service and no browser. The preparation ends by formatting the tree, so
`make cheap-tier` rewrites every formatted file whose layout differs and names
each file it changed, as the full gate does. It SHALL report every failed stage
of a tier together once that tier has finished, exit non-zero when any stage
fails, and say that it is not a verification verdict. The full gate, `make ci`,
runs the stages of both tiers.

#### Scenario: Every cheap stage passes

- **WHEN** `make cheap-tier` runs on a tree whose cheap stages all pass
- **THEN** the preparation runs first and every cheap stage runs after it
- **AND** it exits zero without running any stage of the verify tier

#### Scenario: Two cheap stages fail

- **WHEN** two cheap stages fail in one run
- **THEN** every cheap stage still finishes
- **AND** both failures are named together, each with the tail of its log
- **AND** the command exits non-zero

#### Scenario: The preparation fails

- **WHEN** a preparation stage fails
- **THEN** no cheap stage runs and the command exits non-zero

#### Scenario: A stage joins the cheap tier

- **WHEN** a stage is added to the cheap tier in the stage declaration
- **THEN** both `make ci` and `make cheap-tier` run it

#### Scenario: The cheap tier meets a misformatted file

- **WHEN** `make cheap-tier` runs on a tree holding a misformatted file
- **THEN** its preparation reformats that file and names it
- **AND** the cheap stages read the formatted tree

### Requirement: The local gate formats the code and names each file it changed

`make ci` SHALL lay out every TypeScript, JavaScript, JSON, CSS and Markdown
file the formatter covers with the one pinned Prettier, in place, on every run,
as the last stage of its preparation, so no stage that reads the code starts
before formatting has finished. The gate's own output SHALL name each file it
changed, or say that it changed none. Layout alone SHALL NOT fail the gate.
`make format` SHALL apply the formatter alone in the same way, and
`make cheap-tier`, and `make ci-stage` for a stage after the preparation or for
`Format` itself, format the tree because they run the preparation; they remain
diagnostics, never verdicts. `make ci-stage` for an earlier preparation stage
SHALL stop at that stage and not format. Formatting needs nothing installed on
the host beyond Docker: it runs in a one-shot container of the pinned Node
image.

#### Scenario: A file is misformatted

- **WHEN** `make ci` or `make format` runs on a tree holding a misformatted
  file, in `infra/` or any other formatted area
- **THEN** the file is rewritten in the formatter's layout
- **AND** the output names it under `Formatted <n> file(s):`
- **AND** formatting passes and the gate carries on to its other stages

#### Scenario: The tree is already formatted

- **WHEN** every formatted file is already formatted, including straight after
  a run that reformatted files
- **THEN** no file changes, the output says `Formatter changed no file.` and
  formatting passes
- **AND** a second run leaves the tree byte for byte as the first left it

#### Scenario: The formatter is missing

- **WHEN** the formatter is not installed or cannot run
- **THEN** formatting fails with a message saying so, and the gate, the cheap
  tier or the single stage running it fails

#### Scenario: A file cannot be parsed

- **WHEN** a formatted file cannot be parsed
- **THEN** formatting fails with the formatter's message naming that file
- **AND** the file is neither skipped nor reported as formatted

#### Scenario: A file cannot be parsed beside a file that was rewritten

- **WHEN** formatting rewrites a misformatted file and then fails on a file it
  cannot parse
- **THEN** the output names the rewritten file under `Formatted <n> file(s):`
  before the failure message, so no file the gate changed goes unnamed

#### Scenario: The formatter does not settle

- **WHEN** a third formatting pass still changes files
- **THEN** formatting fails, says that the formatter did not settle after three
  passes and names the files still changing
- **AND** the output names every file the passes rewrote under
  `Formatted <n> file(s):` first
- **AND** the failure report of the gate, the cheap tier or the single stage
  running it shows that whole list, however many files it names, and not only
  the end of the stage's log

#### Scenario: The format script is run by hand without a valid mode

- **WHEN** `scripts/format-tree.sh` is run with no mode, or with a mode other
  than `--write` or `--check`
- **THEN** it prints its usage line, changes no file and exits 2

#### Scenario: Two runs act on one checkout at once

- **WHEN** two gate runs format one checkout at the same time
- **THEN** the outcome is not guaranteed, because the gate takes no lock
  between runs in one checkout
- **AND** the next run formats whatever they left and names it

#### Scenario: A preparation stage before formatting runs on its own

- **WHEN** `make ci-stage` names a preparation stage declared before `Format`
- **THEN** it runs the preparation only as far as that stage and formats
  nothing

### Requirement: CI refuses code that is not formatted

CI SHALL check the layout of every formatted file with the same pinned
Prettier, writing nothing, and SHALL fail naming each file that is not
formatted. The gate's one stage declaration SHALL pair its `Format` stage with
that check, so the parity test fails when CI does not run it. The aggregate CI
result SHALL wait for the check. `make format-check` SHALL run the same check
alone.

#### Scenario: A pushed file is not formatted

- **WHEN** CI runs on a revision holding a file in a formatted area that is not
  formatted
- **THEN** the CI run fails
- **AND** the failure names each unformatted file

#### Scenario: Every file is formatted

- **WHEN** every formatted file is already formatted
- **THEN** the check passes and changes no file
- **AND** running it again on the same revision gives the same verdict

#### Scenario: A file cannot be parsed

- **WHEN** a formatted file cannot be parsed
- **THEN** the check fails with the formatter's message naming that file

#### Scenario: The formatter is missing

- **WHEN** the formatter is not installed or cannot run
- **THEN** the check fails with a message saying so

#### Scenario: The gate's format stage loses its CI check

- **WHEN** the stage declaration pairs `Format` with `make format-check` and no
  CI job runs it
- **THEN** the parity test fails

### Requirement: One ignore file holds everything the formatter leaves alone

The formatter's own ignore file, `.prettierignore`, SHALL be the only list this
repository writes of what the formatter leaves alone, each exclusion beside a
comment giving its reason. It SHALL exclude by name `FRAMEWORK.md`, `AGENTS.md`,
`CLAUDE.md`, `GEMINI.md`, `docs/aircury/`, `.agents/`, `.claude/`, every lock
file, `projects/marketing/public/`, `skills-lock.json`, the duplication budgets
and the lists of accepted findings ESLint writes (`eslint-suppressions.json`),
which their tooling rewrites itself. The formatter SHALL also read the
root `.gitignore`, so untracked output is left alone without being repeated.
No gate script, Make target or CI step SHALL name a formatted area or an
exclusion of its own. Shell scripts, the `Makefile`, YAML and every language
other than TypeScript, JavaScript, JSON, CSS and Markdown SHALL be neither
changed nor checked, whatever extension or file name Prettier would read them
under: `.prettierignore` ignores everything and takes back only the extensions
of the five languages, so a file type nobody listed stays alone until its
extension is added there on purpose. Markdown prose SHALL keep its author's line breaks.

#### Scenario: A vendored or generated file is formatted differently

- **WHEN** a file the ignore file names is laid out other than the formatter
  would lay it out
- **THEN** neither `make format` nor CI's check changes or reports it

#### Scenario: A file of another language Prettier reads is added

- **WHEN** a file Prettier reads under an extension or a name outside the five
  languages' extensions is added, such as a `.htm` page, a `.mjml` template or
  `CITATION.cff`
- **THEN** neither `make format` nor CI's check changes or reports it

#### Scenario: A list of accepted findings or the duplication budgets are re-recorded

- **WHEN** `make lint-suppressions` re-records the lists of accepted findings,
  or the duplication budgets are re-recorded, and nothing else changes
- **THEN** neither `make format` nor CI's check changes or reports them

#### Scenario: A person asks what the formatter leaves alone

- **WHEN** a person reads `.prettierignore`
- **THEN** each exclusion is there with the reason it is excluded

#### Scenario: A Markdown paragraph spans several lines

- **WHEN** the formatter lays out a Markdown paragraph written one sentence per
  line
- **THEN** each sentence stays on its own line

### Requirement: Every gate stage reads the whole tree, whatever the gate was given

`make ci`, `make cheap-tier` and `make ci-stage` SHALL run every stage over the
whole tree whatever `FILES` or `PATHS` is given to them, on their command line
or in the environment, so no stage reports "passed" for a run narrowed to the
named files. A focused check run directly, such as `make lint FILES="a.tsx"` or
`make test-infrastructure PATHS=test/x.test.ts`, SHALL still narrow as it does
today.

#### Scenario: A FILES given to the gate

- **WHEN** the full gate, the cheap tier or one gate stage is run with a
  `FILES` on its command line or in the environment, and reaches the Lint stage
- **THEN** the app lint reads the whole app, as when no `FILES` is given

#### Scenario: A PATHS given to the gate

- **WHEN** the full gate or one gate stage is run with a `PATHS` on its
  command line or in the environment, and reaches the Infrastructure tests stage
- **THEN** the whole infrastructure suite runs with its per-file coverage rule,
  as when no `PATHS` is given

#### Scenario: A focused check run directly

- **WHEN** `make lint FILES="a.tsx"` or `make test-infrastructure PATHS=test/x.test.ts`
  is run directly, the variable on the command line or in the environment
- **THEN** it checks only the named files, as before

### Requirement: The infrastructure tests refuse an unacknowledged infrastructure warning

`make test-infrastructure` SHALL fail when any stack the infrastructure tests
synthesise — the site stack and the certificate stack, for staging and for
production — carries a warning raised while it is synthesised that is not
acknowledged, and its output SHALL name the warning. The tests SHALL
synthesise those stacks with the context the infrastructure's own
configuration gives the deployment. A warning that must stay is acknowledged
at the construct that raises it, by its id, the acknowledgement's message
giving the warning's text, why it is accepted and what would lift it.

#### Scenario: A construct raises a warning nobody acknowledged

- **WHEN** a construct in either stack raises a warning while it is
  synthesised and no acknowledgement names its id
- **THEN** `make test-infrastructure` fails
- **AND** the output names the warning's text and the stack carrying it

#### Scenario: The warning is acknowledged at its construct

- **WHEN** the construct that raises the warning acknowledges its id
- **THEN** that warning does not fail `make test-infrastructure`

#### Scenario: The stacks as they stand

- **WHEN** the infrastructure tests synthesise the stacks as they stand
- **THEN** no stack carries a warning and no warning is acknowledged

### Requirement: The static export's build refuses a warning nobody accepted

`make app-build` (`npm run build` in `projects/marketing`) SHALL fail when the
build prints a warning line on either output stream: a Next.js line marked
`⚠`, a Node.js `(node:<pid>) [<code>] <Kind>Warning:` line (the bracketed code is optional) or an `npm warn` line. It
SHALL pass the build's output through as it comes, and on failure print each
offending line and say where a warning is accepted. A Turbopack issue that must
stay is accepted only in `turbopack.ignoreIssue` in
`projects/marketing/next.config.ts`, with a comment beside the entry giving the
warning's text, why it is accepted and what would lift it; any other warning is
fixed or worked round in the build step with such a comment. A build that fails
on its own keeps its own exit code.

#### Scenario: The build prints a warning line

- **WHEN** the export's build prints a `⚠`, `Warning:` or `npm warn` line that
  nothing accepted
- **THEN** `make app-build` fails and the page-data step does not run
- **AND** the output repeats the line and names `turbopack.ignoreIssue`

#### Scenario: A Turbopack issue is accepted

- **WHEN** a Turbopack issue matches an entry in `turbopack.ignoreIssue`
- **THEN** Turbopack does not print it and it does not fail the build

#### Scenario: A clean build

- **WHEN** the build succeeds and prints no warning line
- **THEN** `make app-build` exits zero and the page-data step runs

### Requirement: The coverage check names every untested source file

The app coverage check (`make test-app`) SHALL measure the product code
(`app/`, `components/` and `lib/`), the site scripts
(`projects/marketing/scripts/`), the repository's tooling (`tools/`) and the
root JavaScript scripts (`scripts/`), and the whole infrastructure test check
(`make test-infrastructure` with no `PATHS`) SHALL measure every source file
under `infra/`. Each SHALL fail, naming the file, when a measured source file
with executable code has no covered line and no exemption entry names it,
including a file no test loads. The rule is held by the coverage tools' own
per-file settings; the repository keeps no separate gate on a percentage of
covered files. Test files and test-only helpers are not measured.

#### Scenario: A new source file has no test

- **WHEN** a source file with executable code is added to any measured area
  and no test covers a line of it
- **THEN** the check covering that area fails
- **AND** its output names that file

#### Scenario: A file holds no executable code

- **WHEN** a measured file holds only type declarations
- **THEN** the check does not name it and no exemption entry is needed

#### Scenario: Every measured file has a covered line

- **WHEN** every measured file outside the exemption list has a covered line
  and the product code meets its aggregate thresholds
- **THEN** both checks pass and name no file
- **AND** a second run on the same commit gives the same verdict and names the
  same files

#### Scenario: A test fails or no coverage is collected

- **WHEN** a test fails, or the run produces no coverage report
- **THEN** the check fails and does not report success

#### Scenario: The infrastructure tests are narrowed

- **WHEN** `make test-infrastructure` runs with `PATHS` naming test files
- **THEN** only those tests run, no coverage is collected and no file is named
  as untested

#### Scenario: A narrowed infrastructure run names no test

- **WHEN** `PATHS` names a test file that does not exist, or matches no test
- **THEN** the check fails, reporting that no tests were found, and names no
  file as untested

### Requirement: Files left untested are listed with their reason

A measured source file deliberately left untested SHALL be named in the
coverage tool's own exclusion list (`coverage.exclude` in
`projects/marketing/vitest.config.mjs`, or `collectCoverageFrom` in
`infra/jest.config.js`), with a comment directly above the entry opening
`exempt:` or `owed:` and giving its reason. An entry is exempt when no test can
sensibly run the file where the coverage tool can see it: a process entry
point, generated code, a configuration read by another tool, code that runs
only in another runtime, or a file a test runs only as a spawned child process,
its comment naming that test. An entry is owed
when no test runs the file at all, dated with the day the rule was adopted and
saying a test that covers it would lift it.

#### Scenario: An exemption entry has no reason

- **WHEN** an entry in either exclusion list, other than the patterns for
  tests, declarations and build output, has no `exempt:` or `owed:` comment
  directly above it
- **THEN** the coverage-rule test fails, naming that entry

#### Scenario: A listed file stays untested

- **WHEN** a file named in an exclusion list has no covered line
- **THEN** the coverage check does not name it

### Requirement: The product code's aggregate coverage thresholds hold

The app coverage check SHALL also hold the product code (`app/`, `components/`
and `lib/`) alone to the line, statement, function and branch thresholds
recorded in `config/coverage-thresholds.json`, measured over the product code
and not over the site scripts, tooling or infrastructure. The file SHALL record
the measurement the thresholds were pinned against and its date. No threshold
is recorded above its measurement, and the line threshold is never recorded
below the C2 floor of 50%.

#### Scenario: Product coverage falls

- **WHEN** the product code measures below any recorded threshold
- **THEN** the app coverage check fails, naming the measure that fell short

#### Scenario: The scripts and tools are less covered than the product

- **WHEN** the site scripts, tooling or root scripts are covered less than the
  product code
- **THEN** the aggregate thresholds are unaffected, as they measure the
  product code alone

### Requirement: The unit test run refuses a focused test

The unit test run (the site's code, the site's scripts and the repository's
own tooling, `make test-app` and any narrowed Vitest run) SHALL fail when a
collected test or group is focused, whether or not the CI marker is set.

#### Scenario: A focused test without the CI marker

- **WHEN** the unit test run collects a focused test (such as `it.only`) and
  its environment carries no `CI` variable, as `make test` starts it
- **THEN** the run fails
- **AND** the output names the focused test and its file

#### Scenario: A focused test with the CI marker

- **WHEN** the unit test run collects a focused test and `CI` is set
- **THEN** the run fails

### Requirement: Test runs refuse a test that makes no assertion

The unit test run and the infrastructure test run (`make test-infrastructure`,
narrowed or whole) SHALL fail a test that completes without making an
assertion, counting every assertion made while the test runs, wherever it is
made.

#### Scenario: An assertion-free test in the unit test run

- **WHEN** a test collected by the unit test run completes without an
  assertion, with or without the CI marker
- **THEN** that test fails and so does the run
- **AND** the output names the test and its file

#### Scenario: An assertion-free test in the infrastructure test run

- **WHEN** a test in the infrastructure test run completes without an
  assertion
- **THEN** that test fails and so does the run
- **AND** the output names the test and its file

#### Scenario: The assertions are made in a helper

- **WHEN** a test makes its assertions inside a helper it calls
- **THEN** it is not counted assertion-free and passes or fails on its own
  result

#### Scenario: A skipped test

- **WHEN** a test is skipped, unconditionally or by its condition
- **THEN** neither run fails it for making no assertion

#### Scenario: A concurrent test in the infrastructure test run

- **WHEN** a test in the infrastructure test run is declared concurrent
  (`it.concurrent` or `test.concurrent`) and completes without an assertion
- **THEN** the run does not fail it for that, because Jest runs no
  `beforeEach` hook for a concurrent test and the guard is such a hook
- **AND** the unit test run still fails a concurrent test that makes no
  assertion

### Requirement: The lint pass refuses an unused or undeclared package

`make lint` SHALL run knip's dependency checks (`knip --dependencies`) over
`projects/marketing/package.json` and over `infra/package.json`, both
`dependencies` and `devDependencies`, with the knip release the app's lock
file installs, and SHALL fail on any package one of them declares and nothing
references, or any package imported without being declared, naming the
package and the manifest. What counts as referenced is what knip's own plugins
find. A package they cannot see is excused in the `ignoreDependencies` of the
`knip.jsonc` in that manifest's own directory (`projects/marketing/knip.jsonc`
or `infra/knip.jsonc`), the one file each run reads, each with a comment giving
its reason, and an excuse that no longer matches anything SHALL fail the lint
pass too.

#### Scenario: The last use of a declared package is removed

- **WHEN** nothing references a package a manifest declares any more
- **THEN** `make lint` fails, naming the package and the manifest

#### Scenario: A package is imported without being declared

- **WHEN** code under either workspace imports a package its manifest does not
  declare and no excuse names
- **THEN** `make lint` fails, naming the package and the importing file

#### Scenario: An excuse outlives its package

- **WHEN** `ignoreDependencies` names a package knip would not report
- **THEN** `make lint` fails, naming the excuse to remove

#### Scenario: An infrastructure package knip cannot see is excused

- **WHEN** a package `infra/package.json` declares is one knip's plugins cannot
  see referenced, and `infra/knip.jsonc` excuses it with a reason
- **THEN** `make lint` passes both knip runs, and an excuse for it placed in
  `projects/marketing/knip.jsonc` instead does not excuse it

#### Scenario: The workspace install is stale

- **WHEN** either workspace's installed dependencies do not match its lock file
- **THEN** `make lint` fails before knip runs, naming `make deps-workspace`

#### Scenario: The manifests as they stand

- **WHEN** knip reads both manifests as they currently stand
- **THEN** it reports no unused, unlisted or unresolved package or binary
