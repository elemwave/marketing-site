# Production Deployment

The production environment is the public marketing website.
It serves every visitor at the site's public address,
and only work that has been released and has passed every CI check reaches it.

### Requirement: Production serves the marketing site at its public address over HTTPS

The production environment SHALL serve the marketing site
at the public `www` address over HTTPS only.

#### Scenario: Visitor opens the public address

- **WHEN** a visitor requests the public address over HTTPS
- **THEN** the system responds successfully and renders the marketing home page

#### Scenario: Visitor opens the public address over plain HTTP

- **WHEN** a visitor requests the public address over HTTP
- **THEN** the system redirects the request to the equivalent HTTPS address

### Requirement: Production is open to every visitor

The production environment MUST serve its pages
without asking the visitor for any credentials.

#### Scenario: Request without credentials

- **WHEN** a request reaches production without credentials
- **THEN** the system serves the requested page

#### Scenario: Request carrying unrelated credentials

- **WHEN** a request reaches production carrying credentials of any kind
- **THEN** the system ignores them and serves the requested page

### Requirement: Directory paths resolve to their page document

The production environment SHALL resolve extension-less paths
to the corresponding page document
so that pretty URLs work without a server runtime.

#### Scenario: Visitor opens the site root

- **WHEN** a visitor requests the root path
- **THEN** the system serves the home page document

#### Scenario: Visitor opens a nested page path

- **WHEN** a visitor requests a nested path with no file extension
- **THEN** the system serves that path's page document

#### Scenario: Visitor opens an unknown path

- **WHEN** a visitor requests a path that has no page document
- **THEN** the system responds with a not-found status and the not-found page

### Requirement: Released work reaches production automatically

The system SHALL publish to production the files that have already passed
every CI check for that revision,
MUST NOT publish a revision whose CI checks did not pass,
MUST NOT publish a later copy of the same source produced at publication time,
MUST allow the same publication to be triggered on demand by a team member who gives a reason,
and MUST NOT report a publication successful until the live public site
has been observed to serve the intended revision and to exhibit
its required visitor-facing behaviours.
Whether a revision passed its checks SHALL be decided only by the checks
of that revision's own push, from whichever branch it was pushed to,
never by a pull request's checks, including when the run that checked it
is named by hand.
Uploading a publication's files MUST remove nothing.
One pass after the cached copies are refreshed and before the live site is observed
SHALL remove every published file that is not a fingerprinted file
and that the new publication does not hold;
that pass MUST write no file, and MUST fail the publication, saying so, if it would write one.
When that pass removed a file, the cached copies MUST be refreshed again,
and the refresh waited for, before the live site is observed,
so that a page or image the pass removed is not served from a copy fetched in the meantime.
The observation of the live site MUST compare the home page's main heading,
the extension-less nested path and the not-found path
with the files just published, and MUST hold none of the site's wording.
An on-demand publication from the default branch MUST refuse a named
revision that is not on that branch, and MUST refuse a named revision
whose push's required checks did not pass, were cancelled, or have not
completed, in both cases before anything is built or published,
leaving the public site serving the previous publication.
The automatic publication MUST be requested only while the verified revision
is still the default branch's newest revision, so that it never moves
production back to an older revision,
and an on-demand publication of an earlier revision of the default branch
MUST still be accepted.

#### Scenario: Work lands on the default branch and passes CI

- **WHEN** a commit is pushed to the default branch
- **AND** every CI check for that commit passes
- **THEN** the files that passed those checks are published to production, and the cached copies are refreshed
- **AND** the publication confirms that production now serves that commit
- **AND** it confirms the live home page responds successfully and its main heading is the main heading of the home page just published
- **AND** it confirms the live home page carries an enforcing content policy, carries no report-only content policy, and that policy does not block the page's own scripts
- **AND** it confirms an insecure request to the live address is redirected to the equivalent secure address
- **AND** it confirms an extension-less nested path that has a page document is served successfully with exactly that page document as just published
- **AND** it confirms a path that has no page document returns a not-found status with exactly the not-found page as just published
- **AND** it confirms a successful response carries no instruction keeping search engines from indexing it or following its links
- **AND** if any of those observations fail, the publication is not reported successful

#### Scenario: Work lands on the default branch and the publication starts while CI is still finishing

- **WHEN** a commit is pushed to the default branch
- **AND** every CI check for that commit has passed
- **AND** the publication starts while the CI run that requested it is still finishing
- **THEN** the files that passed those checks are published to production without a re-run
- **AND** a revision whose push's checks did not pass is still not published, whatever a pull request's checks of the same revision say

#### Scenario: Publication replaces the previous publication's files

- **WHEN** a publication publishes a new release
- **AND** the previous publication holds files the new one does not
- **THEN** nothing is removed while the new files are uploaded, until the new pages are served and the cached copies refreshed
- **AND** then every such file that is not a fingerprinted file is removed, before the live site is observed
- **AND** no fingerprinted file is ever removed
- **AND** if that pass would write a file instead of only removing, the publication fails and says so
- **AND** when that pass removed a file, the cached copies are refreshed again, and the refresh is waited for, before the live site is observed

#### Scenario: A re-run of an older run on the default branch publishes nothing

- **WHEN** a CI run for a commit of the default branch is re-run
- **AND** every CI check for that commit passes
- **AND** that commit is no longer the default branch's newest commit
- **THEN** no publication to production is requested and the CI run still ends successfully
- **AND** the CI run shows a notice naming both that commit and the default branch's newest commit, saying that a person publishes an older revision by requesting the publication on demand
- **AND** production keeps serving the previous publication

#### Scenario: Work lands on the default branch and fails CI

- **WHEN** a commit is pushed to the default branch
- **AND** any CI check for that commit fails or is cancelled
- **THEN** nothing is published and production keeps serving the previous publication

#### Scenario: A newer release arrives while a publication is running

- **WHEN** a production publication is still running
- **AND** another verified commit is dispatched for production
- **THEN** the running publication ends before the next one starts

#### Scenario: Team member requests a publication on demand

- **WHEN** a team member triggers the production publication manually from the default branch
- **AND** gives a reason for it
- **THEN** the same already-checked files are published, and publication does not succeed by producing an unchecked copy instead

#### Scenario: On-demand publication names a revision that is not on the default branch

- **WHEN** a team member triggers the production publication manually from the default branch
- **AND** gives a reason for it
- **AND** the named revision is not on the default branch
- **THEN** nothing is built or published
- **AND** production keeps serving the previous publication

#### Scenario: On-demand publication names a revision whose required checks did not pass

- **WHEN** a team member triggers the production publication manually from the default branch
- **AND** gives a reason for it
- **AND** the checks of the named revision's own push did not pass, were cancelled, or have not completed, or the run named as having checked it was not started by a push
- **THEN** nothing is built or published
- **AND** production keeps serving the previous publication

#### Scenario: On-demand publication names no revision and the default-branch head has not passed required checks

- **WHEN** a team member triggers the production publication manually from the default branch without naming a revision
- **AND** gives a reason for it
- **AND** the checks of the push of the default branch's head have not all passed
- **THEN** nothing is built or published
- **AND** production keeps serving the previous publication

#### Scenario: Publication runs without long-lived cloud credentials

- **WHEN** the publication runs
- **THEN** it authenticates through short-lived, workflow-scoped credentials only

#### Scenario: Publication is requested from any other branch

- **WHEN** a publication is triggered from a branch that is neither the staging branch nor the default branch
- **THEN** nothing is published

#### Scenario: Work lands on the default branch and CI does not pass

- **WHEN** a commit is pushed to the default branch
- **AND** that commit's checks fail or are cancelled
- **THEN** the production Deploy run history records that commit as not published, without publishing it

### Requirement: A publication run that did not finish still leaves its record

This requirement qualifies `Requirement: Released work reaches production automatically`.
A publication run that ends, whether it succeeded, failed or was stopped, SHALL write one record
with the run, naming who started it, the event that started it, its mode, the environment
(none when no environment was selected), the revision it was releasing, the CI run it took the
checked files from (none when no CI run had been resolved) and how it ended: succeeded, failed or
cancelled, as the job reports it.
A successful publication's record SHALL also name the address it published to, and no other
success line is written beside it.
The record MUST NOT repeat a named revision that is not a 40-character hexadecimal object name,
saying instead that the named revision was not of the accepted shape, MUST NOT repeat a CI run
typed by hand, and MUST NOT carry a credential, a stored parameter value or the encoded
credential pair.
A run that only records a revision as not published keeps its single line and writes no record.
A production publication MUST be stopped once it has run for 35 minutes, and a stopped publication
MUST NOT be reported successful.

#### Scenario: A publication fails or is stopped after its first step

- **WHEN** a production publication fails, or is stopped, at any step after its first
- **THEN** one record is still written with the run, naming who started it, the revision, the environment and the outcome
- **AND** the outcome is shown as failed or cancelled, never as succeeded

#### Scenario: A production publication runs past its time limit

- **WHEN** a production publication has been running for 35 minutes
- **THEN** it is stopped and is not reported successful
- **AND** the next waiting production publication starts without a person stepping in

### Requirement: Published assets are cached by their volatility

The production environment MUST cache hashed build assets aggressively,
MUST keep page documents revalidated by browsers on every request
while the site's cache still serves them between publications,
and MUST cache public images in browsers and at the site's cache.

#### Scenario: Visitor reloads after a publication

- **WHEN** a new publication has completed
- **THEN** the visitor receives the newly published page documents
- **AND** the visitor receives the newly published public images
- **AND** unchanged fingerprinted assets are still served from cache
- **AND** the fingerprinted assets of earlier publications are still served, so a page left open across the publication keeps working

#### Scenario: Repeated page request between publications

- **WHEN** a page document is requested again between publications
- **THEN** the site's cache serves it without fetching the published file store

#### Scenario: Browser revalidates a page document on each visit

- **WHEN** a visitor requests a page document they have seen before
- **THEN** the browser revalidates that page document
- **AND** it does not use a stored copy without checking

#### Scenario: Repeated public-image request between publications

- **WHEN** a public image is requested again between publications
- **THEN** the site's cache serves it without fetching the published file store

#### Scenario: Returning visitor does not re-request every public image

- **WHEN** a returning visitor loads a page whose public images they have already received
- **THEN** the browser does not re-request every public image

#### Scenario: Freshness rules that would not be applied fail the check

- **WHEN** a page document, public image, or hashed build asset would be published with the wrong freshness
- **THEN** a verification check fails

### Requirement: Production's infrastructure refuses deletion

Each of the production environment's stacks MUST refuse a request to delete it
until an operator turns its deletion protection off on purpose,
so that a stack delete aimed at production by mistake fails
instead of taking the public site down.
The protection covers deleting a stack as a whole;
it does not guard a delete aimed at a resource inside a stack.
Protection from deletion SHALL be declared as a capability of each environment
in the infrastructure code, never decided from the environment's name;
the staging environment does not carry it.

#### Scenario: A delete is aimed at production

- **WHEN** an operator asks for one of production's stacks to be deleted while its protection is on
- **THEN** the delete is refused
- **AND** the public site keeps being served as before

#### Scenario: Production is deleted on purpose

- **WHEN** an operator turns a production stack's deletion protection off and then deletes that stack
- **THEN** the delete proceeds

#### Scenario: A delete is aimed at staging

- **WHEN** an operator asks for one of staging's stacks to be deleted
- **THEN** the delete proceeds without protection having to be turned off first

#### Scenario: Protection reaches infrastructure that already exists

- **WHEN** a production stack that existed before its protection was declared is next deployed
- **THEN** it carries deletion protection from that deployment on

### Requirement: A page left open across a publication keeps working

A publication MUST NOT remove a fingerprinted file that an earlier publication uploaded,
so that a page loaded before the publication can still fetch every file of its own release,
and navigating from such a page to a page whose data it had not fetched
MUST still load the new release in full.
A verification check MUST fail if any publication step would remove
a fingerprinted file that is already published.

#### Scenario: A page open from an earlier release asks for a file of its own release

- **WHEN** a visitor has a page open that was loaded before a publication
- **AND** after the publication the page asks for a fingerprinted file of its own release that it had not loaded yet
- **THEN** the file is answered successfully, and the page does not show the failure screen for want of it

#### Scenario: A page open from an earlier release navigates to a page it had not fetched

- **WHEN** a visitor with a page open from before a publication navigates to a page whose data the open page had not fetched
- **THEN** the new release's page is loaded in full, not run with the earlier release's code

#### Scenario: A publication stops partway through its upload

- **WHEN** a publication stops after uploading only some of the new fingerprinted files
- **THEN** every earlier release's fingerprinted files are still served
- **AND** the next publication uploads whatever is missing

#### Scenario: A revision is published again

- **WHEN** the same revision is published again
- **THEN** no fingerprinted file is removed, and files already published under the same name stay as they are

#### Scenario: A publication step would remove published fingerprinted files

- **WHEN** a publication step would remove a fingerprinted file that is already published
- **THEN** a verification check fails

### Requirement: The live check holds each publication to its security headers and its home page's own files

The publication MUST NOT be reported successful unless the home page, the revision marker,
the nested page and the not-found page of the live public site each carry the transport,
sniffing, framing and referrer instructions the site's declared security-header policy names,
with the values it names,
and unless every script and style sheet the home page requests from the site's own address
is answered with a success status and its own type,
and no script error is raised while the home page loads.
These judgements MUST read only status codes, response types, header values
and whether a script error was raised, never the wording of a page or an error;
the redirect of an insecure request is judged as before and not for these headers.

#### Scenario: A page response lacks a declared security header or carries another value

- **WHEN** the live check receives the home page, the revision marker, the nested page or the not-found page
- **AND** that response lacks the declared transport, sniffing, framing or referrer instruction, or carries a different value
- **THEN** the publication is not reported successful
- **AND** the failure names the path, the header, and the value received or that it was missing

#### Scenario: A security header arrives in another letter case, spacing or directive order

- **WHEN** a declared security header arrives with different letter case, spaces around its value, or its transport directives in another order
- **THEN** the live check accepts it
- **AND** a value it cannot read, or several values joined into one, fails the check naming what was received

#### Scenario: The declared security-header policy changes

- **WHEN** the site's declared security-header policy changes one of those values
- **THEN** the live check expects the new value, holding no copy of its own

#### Scenario: A home-page script or style sheet is not served as itself

- **WHEN** a script or style sheet the home page requests from the site's own address is answered with any status but success, or with a type that is not a script or a style sheet, or gets no answer
- **THEN** the publication is not reported successful
- **AND** the failure names the file and, for an answer, its status and type

#### Scenario: A script error is raised while the home page loads

- **WHEN** a script error is raised in the home page while it loads, a script that does not parse included
- **THEN** the publication is not reported successful
- **AND** the failure names the page and says a script error was raised

#### Scenario: The home page requests no script or no style sheet

- **WHEN** the home page requests no script or no style sheet from the site's own address
- **THEN** the publication is not reported successful, saying the page loaded none

#### Scenario: Several judgements fail at once

- **WHEN** several of these judgements fail
- **THEN** each failure is named on a line of its own

### Requirement: Every publication run names why it ran

Every publication run's name MUST show its reason, the revision it publishes and the environment.
A publication a team member starts by hand to publish MUST NOT go ahead without a reason:
it MUST stop at its first step, before it reads any revision or obtains any cloud credential.
The automatic publication MUST give the first line of the revision's commit message as its reason,
or, when that line is empty, a reason saying it is CI's automatic publication of that revision.
A reason MUST be shown as plain text and MUST NOT be run as a command or read as formatting.
A run that only records a revision as not published needs no reason.

#### Scenario: Team member requests a publication without a reason

- **WHEN** a team member triggers the production publication manually from the default branch to publish, with no reason or a reason made only of spaces
- **THEN** the run stops at its first step, before it reads any revision or obtains any cloud credential, saying that a reason is required
- **AND** nothing is published
- **AND** a run given no reason at all cancels no publication in progress and waits for none

#### Scenario: A publication run is listed in the run history

- **WHEN** a production publication run starts
- **THEN** its name shows its reason, the revision it publishes and the environment

#### Scenario: CI requests the publication of a verified revision

- **WHEN** CI requests the production publication of a revision it has verified
- **THEN** the reason it gives is the first line of that revision's commit message
- **AND** when that line is empty, the reason says that this is CI's automatic publication of that revision

#### Scenario: A reason holds characters that mean something to a command line or to formatting

- **WHEN** a reason typed by hand or taken from a commit message holds such characters
- **THEN** it is shown as plain text, and it is never run as a command

#### Scenario: A revision is recorded as not published

- **WHEN** a run is requested only to record a revision as not published to production
- **THEN** it needs no reason and publishes nothing
- **AND** its name shows that it records an unpublished revision, with the revision and the environment
