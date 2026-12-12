# Publish production from `main` on the staging design

## Context

The marketing site is replacing the page currently answering at `www.elemwave.com`.
Staging already runs on a private S3 bucket behind CloudFront,
provisioned with CDK and published by a workflow CI dispatches
([Host the staging site on S3 and CloudFront, provisioned with CDK](/specs/decisions/staging-on-s3-and-cloudfront.md)).
Production needs the same hosting, but it is public and indexed,
it is released from `main` rather than `staging`,
and its content policy must never break the pages visitors are served mid-publication.

The bare `elemwave.com` already redirects to `https://www.elemwave.com`
through the registrar's domain forwarding,
and the zone is still in Google's DNS rather than Route 53.

## Decision

- **Production is a second environment of the same CDK app,**
  not a separate project.
  `index.ts` describes each environment once —
  its domain, whether it demands the shared credentials,
  and whether search engines may index it —
  and `ENVIRONMENT` (`staging` or `production`) selects which one is synthesised.
  Stack, bucket and edge resource names follow the environment,
  so production gets `elemwave-website-production-certificate`
  and `elemwave-website-production`
  without touching any staging resource.
- **Production serves `www.elemwave.com` only.**
  The bare domain stays with the registrar's forwarding to `www`:
  the Google zone cannot point an apex record at CloudFront,
  and the forwarding already does what is needed.
- **Production is public and indexable.**
  Its viewer-request function resolves paths and demands no credentials,
  and its response headers policy carries no `X-Robots-Tag`.
  Staging keeps both, so an accidental link still never indexes it.
  Synthesising production needs no credentials at all.
- **Publication freshness is the same per-prefix policy as staging.**
  Production is a second environment of the same app and the same workflow,
  so hashed `_next/static` assets, public `images/`, and page documents
  take the same freshness as the staging upload decision
  ([Host the staging site on S3 and CloudFront, provisioned with CDK](/specs/decisions/staging-on-s3-and-cloudfront.md)) rather than a
  production-specific set of cache headers.
- **One deploy workflow, keyed by branch.**
  `deploy.yml` serves both environments:
  dispatched against `staging` it publishes staging,
  against `main` it publishes production,
  and against any other branch it stops before doing anything.
  On `staging`, the last CI job dispatches it with the verified commit.
  On `main`, it dispatches it only while that commit is still the newest
  commit of `main`, and otherwise ends green with a notice naming both
  commits, so a re-run of an older CI run that holds this check never moves production back.
  A person's own run of the workflow still publishes any revision they name.
  On-demand use of the same workflow refuses an off-branch or unchecked named
  revision before it builds, and it runs that decision from the dispatched
  revision rather than from the named one, so an untrusted tree cannot replace
  the gate.
  Two near-identical workflows were rejected as duplicated steps that would drift apart.
  Staging runs still cancel a superseded run;
  production runs queue, so a newer run never cancels a publication partway through its upload.
  A production publication's own 35-minute limit can still stop it, and a publication stopped that way
  may have left some uploads done and others not.
- **Production reuses the `github-action` role.**
  Its trust policy admits both the `staging` and the `main` branch,
  and its permissions cover both site buckets.
  A separate production role was considered and rejected by the maintainer
  in favour of one role to administer.
  Trade-off: a workflow running from `staging` could, if altered,
  write to the production bucket.
  A repository ruleset on `staging` is what guards against that:
  only the repository administrator role
  can create, update, force-push to or delete `staging`,
  so nobody else can change the workflow that runs from it,
  not even while `staging` is absent between a release and the next.
  The ruleset requires no pull request and no review.
  The pipeline pushes as an administrator and lands work directly,
  so a change an administrator makes to `staging`, the pipeline's included,
  is reviewed by nothing the host enforces;
  that is the residual this trade-off accepts.
  A separate production role is reopened when a change lands on `staging`
  that the ruleset should have refused.
  The ruleset is a repository setting, not a file in this repository:
  an administrator creates it, and the rules the host applies to `staging`
  show it.
  The role is also trusted by the `main` branch of `elemwave/infrastructure`,
  so the production bucket permissions reach that repository as well.
- **The content policy admits the published pages' scripts while they are replaced.**
  The policy names each inline script by hash,
  and CloudFront applies a new policy before the new documents are uploaded
  and the cache is refreshed.
  Before synthesising, the workflow downloads the page documents already in the bucket,
  and the policy admits their hashes as well as the new build's.
  The next publication drops them.
  A two-phase deployment (widen, upload, narrow) was rejected
  for doubling the CloudFront update on every release;
  carrying the policy in each document through a `<meta>` element was rejected
  because it cannot express `frame-ancestors`
  and would weaken the header policy the standards test.
  The two-phase deployment is reopened when a page's scripts are reported,
  or shown by a test, to be blocked while a publication replaces them.
- **The production certificate and the `www` record are manual, one-off steps,**
  exactly as for staging, and for the same reason.
  Managing them in the stack is reopened when the certificate lapses unnoticed,
  or the record needs changing more than once in a year.

## Consequences

- `www.elemwave.com` moves from its current host to CloudFront
  once an operator repoints its CNAME.
  Until then the first production publication fails its revision check,
  because the address still answers from the old host;
  re-running it after the switch confirms the release.
- Staging deployments run through `deploy.yml`.
  GitHub dispatches a workflow by the file on the default branch,
  so a change to `deploy.yml` reaches staging dispatch only once it is on `main`,
  and a staging push that depends on the change may fail to dispatch until then.
- Collaborators with write access cannot create, push to or merge into
  `staging`; an administrator lands their work.
  Whatever creates, pushes to, force-pushes or recreates `staging`,
  the pipeline and the release included, runs as an administrator.
  This is reopened when a second person needs to land work on `staging`
  without an administrator.
