# Record unpublished trusted-branch revisions in the Deploy run list

## Context

A push to `staging` or `main` that fails or is cancelled in CI left no
trace anywhere in the Deploy workflow's own run list: `dispatch-deploy`
only fires once `ci` has succeeded, so the environment kept serving its
last publication with nothing recording that a newer revision existed
and was never published. A person could only notice the lag by
comparing the branch head against the last successful Deploy run by
hand.

## Decision

`ci.yml` gains a `record-unpublished` job, parallel to `dispatch-deploy`
and sharing its `needs: [ci]`. It dispatches `deploy.yml` with
`mode: record` whenever `ci` concludes anything but success on a
trusted-branch push (`needs.ci.result != 'success'`, wrapped in
`always()` so it still runs when `ci` itself did not run to completion).
That covers a failure, a cancelled `ci` job, and a run cancelled as a
whole, by hand or by a newer push, where `ci`'s own `!cancelled()` guard
leaves it `skipped`. `deploy.yml` gains a `mode` choice input (`publish`, the
default, or `record`): in `record` mode it reports the unpublished
revision to its own step summary and every other step after
environment selection is skipped, via a shared `&publish_only` anchor
(`${{ inputs.mode == 'publish' }}`) applied to each of them, or, for the
publication record that ends the job, the same condition spelled out beside
`always()`. That covers
every step that touches AWS, CDK, S3 or CloudFront, and also the
publication gate and the checked-export download
([Publish the export CI already checked, not a second build](/specs/decisions/publish-the-checked-export.md)): the gate refuses a
malformed revision or one that is not on the dispatched branch, and the
step resolving the CI run whose export is downloaded refuses a revision
whose push's checks did not pass, which is
exactly the revision a record run reports, and a record run publishes
nothing for the gate to protect.

`dispatch-deploy` and `record-unpublished` are mutually exclusive by
construction, not by an explicit check against each other. GitHub
Actions implicitly prepends `success()` to any `if:` that names no
status-check function, so `dispatch-deploy`'s condition — unchanged by
this decision — already only evaluates true once `ci` has succeeded;
`record-unpublished`'s condition requires the opposite outcome. A
revision is therefore never both published and recorded as unpublished.

`deploy.yml`'s `concurrency.group` is scoped by `mode` as well as
branch (`deploy-${{ github.ref_name }}-${{ inputs.mode }}`). A
record-mode dispatch only writes a step-summary line and holds no
resource a later run needs to wait for; sharing one group per branch
would let a later commit's failed CI cancel an earlier commit's
still-running publish through `cancel-in-progress`, leaving the
environment mid-upload with nothing to finish or roll it back.
A record run's group also carries its `target_sha`: its step summary is
the only place the unpublished revision is named, so a record cancelled
or replaced by the next one would leave that revision unrecorded.

Rejected: a new gating input on the existing `publish` path, which
would have broken on-demand publication from the Actions UI; a separate
recording workflow, which would leave the gap in Deploy's own run list
this decision is about, rather than closing it where a person already
looks.

## Consequences

- Every trusted-branch push whose `ci` does not succeed dispatches `deploy.yml` once in `record` mode, so a failed or cancelled revision shows in Deploy's own run list, at the cost of one extra, publish-free run per such push. A separate recording workflow is reopened when record runs outnumber publish runs in Deploy's run list over a month.
- Every step after environment selection in `deploy.yml` must keep the shared `&publish_only` anchor, or a record run would touch AWS or refuse the revision it exists to report. The one exception is the publication record that ends the job: it spells the same publish-mode condition out beside `always()`, because the alias cannot carry a status function and a step without one is skipped once an earlier step has failed, so a failed, cancelled or timed-out publication would leave no record. A record run still does nothing after environment selection but report the unpublished revision.
- The `mode` input and the `concurrency.group` scoping by `mode` and, for a record run, `target_sha`, must stay in step with the job that dispatches them.
- `dispatch-deploy` and `record-unpublished` stay mutually exclusive only through the status checks in their conditions, so a change to either condition has to preserve that.
- A record run publishes nothing: the environment keeps serving its last publication until a later revision passes.
