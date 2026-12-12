# Bind every account to `main`'s protection, with no review bypass

## Context

The agreed code-review level is `R3`: one approval, given through the
host's review feature, on every change before it reaches production.
`main` is the branch production is published from. Its protection requires
the `CI` check and one approving review from a code owner, but it exempts
the repository administrators and allows one named account to skip the
required review, so review can be skipped on that branch. The host still
applies it that way.

## Decision

`main`'s protection binds every account, the repository administrators and
the account the pipeline merges with included, and no user, team or app may
skip the required review.

The release path is left without a check of approvals. Once applied, the
protection refuses an unapproved merge before it happens, and an account
able to skip review could as easily edit such a check out in the same push.

The pipeline cannot change the host's settings, so a repository
administrator applies them through EWM-234's merge actions on the release
pull request. The host does not apply them yet: until a repository
administrator runs those merge actions, the administrators and `j-d` can
merge into `main` without review.

## Consequences

- Once the protection is applied, every merge into `main`, releases
  included, waits for an approving review from a code owner. A comment or a
  chat message saying "approved" does not count.
- The release path does not read approvals.
  [The deviations file](/docs/development-standards-deviations.md) records
  that, with what reopens it.
- While the protection is not applied, the deviations file also records
  that `main`'s protection exempts administrators and lets `j-d` skip
  review; it reopens when EWM-234's merge actions are run and a read of
  `main`'s protection shows administrators enforced and no review bypass
  allowances.
- If `main`'s protection, once applied, stops binding every account, those
  deviations and this record are revisited together.
