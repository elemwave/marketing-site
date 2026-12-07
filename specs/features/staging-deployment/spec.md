# Staging Deployment

The staging environment is the pre-production copy of the marketing website.
It lets the team review merged work on a public URL
before anything reaches the production site.

### Requirement: Staging serves the marketing site over HTTPS

The staging environment SHALL serve the marketing site
at the staging subdomain over HTTPS only.

#### Scenario: Reviewer opens the staging subdomain

- **WHEN** a reviewer requests the staging subdomain over HTTPS with valid credentials
- **THEN** the system responds successfully and renders the marketing home page

#### Scenario: Reviewer opens the staging subdomain over plain HTTP

- **WHEN** a reviewer requests the staging subdomain over HTTP
- **THEN** the system redirects the request to the equivalent HTTPS address

### Requirement: Staging is restricted to people holding the shared credentials

The staging environment MUST reject any request
that does not carry the shared staging credentials.

#### Scenario: Request without credentials

- **WHEN** a request reaches staging without credentials
- **THEN** the system responds with an unauthorised status
- **AND** the response invites the client to present credentials for the staging realm

#### Scenario: Request with incorrect credentials

- **WHEN** a request presents credentials that do not match the shared ones
- **THEN** the system responds with an unauthorised status
- **AND** no page content is disclosed

### Requirement: Staging is excluded from search engines

The staging environment MUST instruct search engines
not to index any of its responses.

#### Scenario: Crawler receives a staging response

- **WHEN** any staging response is returned
- **THEN** it carries an instruction not to index and not to follow its links

### Requirement: Directory paths resolve to their page document

The staging environment SHALL resolve extension-less paths
to the corresponding page document
so that pretty URLs work without a server runtime.

#### Scenario: Reviewer opens the site root

- **WHEN** a reviewer requests the root path
- **THEN** the system serves the home page document

#### Scenario: Reviewer opens a nested page path

- **WHEN** a reviewer requests a nested path with no file extension
- **THEN** the system serves that path's page document

#### Scenario: Reviewer opens an unknown path

- **WHEN** a reviewer requests a path that has no page document
- **THEN** the system responds with a not-found status and the not-found page

### Requirement: Merged work reaches staging automatically

The system SHALL publish to staging the files that have already passed
every CI check for that revision,
MUST NOT publish a revision whose CI checks did not pass,
MUST NOT publish a later copy of the same source produced at publication time,
MUST allow the same publication to be triggered on demand by a team member who gives a reason,
and MUST NOT report a publication successful until the live pre-production copy
has been observed to serve the intended revision and to exhibit
its required visitor-facing behaviours, including the credential gate
and the search-exclusion instruction on a successful authenticated response.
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
An on-demand publication from the staging branch MUST refuse a named
revision that is not on that branch, and MUST refuse a named revision
whose push's required checks did not pass, were cancelled, or have not
completed, in both cases before anything is built or published,
leaving staging serving the previous publication.

#### Scenario: Work lands on the staging branch and passes CI

- **WHEN** a commit is pushed to the staging branch
- **AND** every CI check for that commit passes
- **THEN** the files that passed those checks are published to staging, and the cached copies are refreshed
- **AND** the publication confirms that staging now serves that commit
- **AND** it confirms the live home page responds successfully and its main heading is the main heading of the home page just published, using the shared credentials
- **AND** it confirms the live home page carries an enforcing content policy, carries no report-only content policy, and that policy does not block the page's own scripts
- **AND** it confirms an insecure request to the live address is redirected to the equivalent secure address
- **AND** it confirms an extension-less nested path that has a page document is served successfully with exactly that page document as just published
- **AND** it confirms a path that has no page document returns a not-found status with exactly the not-found page as just published
- **AND** it confirms a request without credentials receives an unauthorised status and a challenge to present credentials
- **AND** it confirms a successful authenticated response instructs search engines neither to index it nor to follow its links
- **AND** if any of those observations fail, the publication is not reported successful

#### Scenario: Work lands on the staging branch and the publication starts while CI is still finishing

- **WHEN** a commit is pushed to the staging branch
- **AND** every CI check for that commit has passed
- **AND** the publication starts while the CI run that requested it is still finishing
- **THEN** the files that passed those checks are published to staging without a re-run
- **AND** a revision whose push's checks did not pass is still not published, whatever a pull request's checks of the same revision say

#### Scenario: Publication replaces the previous publication's files

- **WHEN** a publication publishes a new release
- **AND** the previous publication holds files the new one does not
- **THEN** nothing is removed while the new files are uploaded, until the new pages are served and the cached copies refreshed
- **AND** then every such file that is not a fingerprinted file is removed, before the live site is observed
- **AND** no fingerprinted file is ever removed
- **AND** if that pass would write a file instead of only removing, the publication fails and says so
- **AND** when that pass removed a file, the cached copies are refreshed again, and the refresh is waited for, before the live site is observed

#### Scenario: Work lands on the staging branch and fails CI

- **WHEN** a commit is pushed to the staging branch
- **AND** any CI check for that commit fails or is cancelled
- **THEN** nothing is published and staging keeps serving the previous publication

#### Scenario: Reviewer requests a publication on demand

- **WHEN** a team member triggers the staging publication manually
- **AND** gives a reason for it
- **THEN** the same already-checked files are published, and publication does not succeed by producing an unchecked copy instead

#### Scenario: On-demand publication names a revision that is not on the staging branch

- **WHEN** a team member triggers the staging publication manually from the staging branch
- **AND** gives a reason for it
- **AND** the named revision is not on the staging branch
- **THEN** nothing is built or published
- **AND** staging keeps serving the previous publication

#### Scenario: On-demand publication names a revision whose required checks did not pass

- **WHEN** a team member triggers the staging publication manually from the staging branch
- **AND** gives a reason for it
- **AND** the checks of the named revision's own push did not pass, were cancelled, or have not completed, or the run named as having checked it was not started by a push
- **THEN** nothing is built or published
- **AND** staging keeps serving the previous publication

#### Scenario: On-demand publication names no revision and the staging-branch head has not passed required checks

- **WHEN** a team member triggers the staging publication manually from the staging branch without naming a revision
- **AND** gives a reason for it
- **AND** the checks of the push of the staging branch's head have not all passed
- **THEN** nothing is built or published
- **AND** staging keeps serving the previous publication

#### Scenario: Publication runs without long-lived cloud credentials

- **WHEN** the publication runs
- **THEN** it authenticates through short-lived, workflow-scoped credentials only

#### Scenario: Work lands on the staging branch and CI does not pass

- **WHEN** a commit is pushed to the staging branch
- **AND** that commit's checks fail or are cancelled
- **THEN** the staging Deploy run history records that commit as not published, without publishing it

### Requirement: A publication run that did not finish still leaves its record

This requirement qualifies `Requirement: Merged work reaches staging automatically`.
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
A staging publication MUST be stopped once it has run for 35 minutes, and a stopped publication
MUST NOT be reported successful.
A run cancelled because a newer staging revision supersedes it still writes its record.

#### Scenario: A publication fails or is stopped after its first step

- **WHEN** a staging publication fails, or is stopped, at any step after its first
- **THEN** one record is still written with the run, naming who started it, the revision, the environment and the outcome
- **AND** the outcome is shown as failed or cancelled, never as succeeded

#### Scenario: A staging publication runs past its time limit

- **WHEN** a staging publication has been running for 35 minutes
- **THEN** it is stopped and is not reported successful
- **AND** its record is still written, with the outcome shown as failed or cancelled, as the job reports it

#### Scenario: A newer staging revision supersedes a running publication

- **WHEN** a staging publication is cancelled because a newer staging revision is dispatched
- **THEN** the cancelled run still writes its record, with the outcome shown as cancelled

### Requirement: Published assets are cached by their volatility

The staging environment MUST cache hashed build assets aggressively,
MUST keep page documents revalidated by browsers on every request
while the site's cache still serves them between publications,
and MUST cache public images in browsers and at the site's cache.

#### Scenario: Reviewer reloads after a publication

- **WHEN** a new publication has completed
- **THEN** the reviewer receives the newly published page documents
- **AND** the reviewer receives the newly published public images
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

### Requirement: A page left open across a publication keeps working

A publication MUST NOT remove a fingerprinted file that an earlier publication uploaded,
so that a page loaded before the publication can still fetch every file of its own release,
and navigating from such a page to a page whose data it had not fetched
MUST still load the new release in full.
A verification check MUST fail if any publication step would remove
a fingerprinted file that is already published.

#### Scenario: A page open from an earlier release asks for a file of its own release

- **WHEN** a reviewer has a page open that was loaded before a publication
- **AND** after the publication the page asks for a fingerprinted file of its own release that it had not loaded yet
- **THEN** the file is answered successfully, and the page does not show the failure screen for want of it

#### Scenario: A page open from an earlier release navigates to a page it had not fetched

- **WHEN** a reviewer with a page open from before a publication navigates to a page whose data the open page had not fetched
- **THEN** the new release's page is loaded in full, not run with the earlier release's code

#### Scenario: A publication stops partway through its upload

- **WHEN** a publication stops after uploading only some of the new fingerprinted files
- **THEN** every earlier release's fingerprinted files are still served
- **AND** the next publication uploads whatever is missing

#### Scenario: A revision is published again

- **WHEN** the same revision is published again, or a newer staging publication cancels one in progress
- **THEN** no fingerprinted file is removed, and files already published under the same name stay as they are

#### Scenario: A publication step would remove published fingerprinted files

- **WHEN** a publication step would remove a fingerprinted file that is already published
- **THEN** a verification check fails

### Requirement: The live check holds each publication to its security headers and its home page's own files

The publication MUST NOT be reported successful unless the home page, the revision marker,
the nested page and the not-found page of the live pre-production copy each carry the transport,
sniffing, framing and referrer instructions the site's declared security-header policy names,
with the values it names,
and unless every script and style sheet the home page requests from the site's own address
is answered with a success status and its own type,
and no script error is raised while the home page loads.
These judgements MUST read only status codes, response types, header values
and whether a script error was raised, never the wording of a page or an error;
the redirect of an insecure request and the credential challenge are judged as before and not for these headers.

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

- **WHEN** a team member triggers the staging publication manually from the staging branch to publish, with no reason or a reason made only of spaces
- **THEN** the run stops at its first step, before it reads any revision or obtains any cloud credential, saying that a reason is required
- **AND** nothing is published
- **AND** a run given no reason at all cancels no publication in progress and waits for none

#### Scenario: A publication run is listed in the run history

- **WHEN** a staging publication run starts
- **THEN** its name shows its reason, the revision it publishes and the environment

#### Scenario: CI requests the publication of a verified revision

- **WHEN** CI requests the staging publication of a revision it has verified
- **THEN** the reason it gives is the first line of that revision's commit message
- **AND** when that line is empty, the reason says that this is CI's automatic publication of that revision

#### Scenario: A reason holds characters that mean something to a command line or to formatting

- **WHEN** a reason typed by hand or taken from a commit message holds such characters
- **THEN** it is shown as plain text, and it is never run as a command

#### Scenario: A revision is recorded as not published

- **WHEN** a run is requested only to record a revision as not published to staging
- **THEN** it needs no reason and publishes nothing
- **AND** its name shows that it records an unpublished revision, with the revision and the environment
