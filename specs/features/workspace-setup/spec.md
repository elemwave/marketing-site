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
application and workspace installations, the duplication check's detector
and the volume a convergence red run fills. Whether the cache can be used
SHALL be decided before installing, by trying to create and write the
project's place in it. A cache that cannot be used SHALL be reported once and
skipped, and SHALL never make an installation fail. Where no cache is
offered, every installation SHALL behave as it did before.

#### Scenario: A worker offers a cache that can be used
- **WHEN** an installation or the duplication check runs on a worker whose
  cache can be written
- **THEN** every package it downloads is kept in the project's place in that
  cache
- **AND** nothing of the cache is written inside the checkout

#### Scenario: A second installation finds every package in the cache
- **WHEN** dependencies the cache already holds are installed again into an
  empty installation, with the package registry unreachable
- **THEN** the installation succeeds from the cache alone
- **AND** the duplication check's second run downloads nothing for its
  detector

#### Scenario: No cache is offered
- **WHEN** no shared package cache is offered
- **THEN** every installation runs as before, keeping nothing after it ends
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
infrastructure type-check, the app tests with coverage, the infrastructure
tests and the dependency audit, SHALL refuse to run when the workspace it reads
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

#### Scenario: The full verification gate runs
- **WHEN** the full gate runs
- **THEN** it refreshes both installs first, so the refusal adds no step and no
  failure

### Requirement: The dependency audit judges every installed dependency

The dependency audit SHALL judge every dependency a workspace installs,
development tooling included, and SHALL fail on any high or critical advisory
not covered by a current exception recorded with a reason and an expiry.
Development tooling runs on developer and CI machines, so it is not left out.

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

#### Scenario: A recorded advisory is below the blocking threshold
- **WHEN** an advisory below the high severity threshold is covered by a
  current exception
- **THEN** the exception is recognised as matching the reported advisory
- **AND** the audit continues to fail if that exception expires or the
  advisory disappears
- **AND** an advisory below the threshold without an exception does not
  become a blocking finding

#### Scenario: npm answers without an audit report
- **WHEN** `npm audit --json` answers with anything other than one JSON object
  holding a numeric `auditReportVersion` and an object `vulnerabilities`, such
  as the error object npm prints when it cannot reach the advisory service
- **THEN** the audit fails, saying it could not run and that nothing was
  audited
- **AND** the output shows what npm said, and says in plain words when the
  advisory service could not be reached
- **AND** the output names no recorded exception and gives no advice about
  removing or extending one

### Requirement: The lint pass also covers the repository's own tooling
`make lint` SHALL check every JavaScript source and test file under
`tools/` against rules suited to plain Node.js tooling, in addition to
its existing coverage of `projects/marketing` under that project's own,
web-framework-specific rules.

#### Scenario: A file under tools/ violates a rule
- **WHEN** the lint pass runs and a file under `tools/` violates a rule
- **THEN** the lint pass fails
- **AND** the output names the offending file and problem

#### Scenario: tools/ holds no violation
- **WHEN** the lint pass runs against `tools/` as it currently stands
- **THEN** it reports no problem for `tools/`

#### Scenario: tools/ holds only its own config
- **WHEN** the lint pass runs and `tools/` holds no file but `eslint.config.mjs`
- **THEN** the lint pass exits successfully and reports no problem

### Requirement: The lint pass reads source, not what the browser tests leave behind
`make lint` SHALL NOT read `projects/marketing/playwright-report/` or
`projects/marketing/test-results/`, the output `make e2e` leaves in the
checkout, and SHALL still read every source file of `projects/marketing` it
read before.

#### Scenario: Lint after the browser tests
- **WHEN** `make e2e` has written `projects/marketing/playwright-report/` and
  `projects/marketing/test-results/` and the tree is otherwise unchanged
- **THEN** `make lint` reports no problem in either directory and passes as it
  does on a fresh checkout

#### Scenario: Source stays covered
- **WHEN** the lint pass runs
- **THEN** every app source, test and configuration file it read before is
  still read

### Requirement: The complexity plugin's version is tied to its reading
`eslint-plugin-sonarjs` is loaded only by the code-shape complexity pass, so
the lint pass and the complexity pass must not be satisfiable out of step.

#### Scenario: The locked plugin version differs from the measured one
- **WHEN** the lint pass or the complexity pass runs and the lock file resolves
  `eslint-plugin-sonarjs` at a version other than the one recorded in
  `shape-plugin-version.json`
- **THEN** the pass fails
- **AND** the output names both versions and the complexity commands to run

#### Scenario: The plugin version matches its record
- **WHEN** the locked and recorded versions are equal
- **THEN** neither pass is affected

#### Scenario: The complexity baseline is re-recorded
- **WHEN** the complexity baseline is updated or its drift applied
- **THEN** the locked plugin version is recorded with it
