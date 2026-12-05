# Bind every account to `main`'s protection, with no review bypass

## Context

The agreed code-review level is `R3`: one approval, given through the
host's review feature, on every change before it reaches production.
`main` is the branch production is published from. Its protection required
the `CI` check and one approving review from a code owner, but it exempted
the repository administrators and allowed one named account to skip the
required review, so review could be skipped on that branch.

## Decision

`main`'s protection binds every account, the repository administrators and
the account the pipeline merges with included, and no user, team or app may
skip the required review.

The release path is left without a check of approvals. The protection
refuses an unapproved merge before it happens, and an account able to skip
review could as easily edit such a check out in the same push.

The pipeline cannot change the host's settings, so a repository
administrator applies them as merge actions of the release pull request.

## Consequences

- Every merge into `main` waits for an approving review from a code owner.
  A comment or a chat message saying "approved" does not count.
- The release path does not read approvals.
  [The deviations file](/docs/development-standards-deviations.md) records
  that, with what reopens it.
- If `main`'s protection stops binding every account, that deviation and
  this record are revisited together.
