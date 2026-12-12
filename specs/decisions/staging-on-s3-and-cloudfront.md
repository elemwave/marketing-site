# Host the staging site on S3 and CloudFront, provisioned with CDK

## Context

The marketing site needs a staging environment
where the team can review merged work before it reaches production.
The site is a Next.js application
that holds no server-side behaviour at all:
no API routes, no server actions, no request-time rendering.
Booking is handed to Calendly
([Embed Calendly's own popup modal as the booking dialog](/specs/decisions/calendly-popup-modal-booking-dialog.md)).

Two constraints shape the design.
The `elemwave.com` DNS zone is hosted outside AWS
(the authoritative name servers are Google's),
so Route 53 cannot validate certificates or publish records automatically.
And the repository already targets AWS,
with `eu-west-1` as the project region.

## Decision

- The marketing app is a Next.js **static export** (`output: "export"`).
  The whole site is a directory of files,
  so staging needs no server runtime.
  The root `Dockerfile` holds only the `base` stage,
  which `docker compose` targets for `next dev`.
- Staging is an **S3 bucket, private, fronted by CloudFront** through an
  Origin Access Control.
  The bucket has no public access and no website hosting;
  CloudFront is the only reader.
- The AWS resources are defined in **CDK (TypeScript)** under `infra/`,
  split into two stacks by lifecycle rather than by resource type:
  - `elemwave-website-staging-certificate` (`us-east-1`) — the ACM certificate,
    deployed once by an operator.
    CloudFront only accepts certificates from `us-east-1`.
  - `elemwave-website-staging` (`eu-west-1`) — bucket, distribution, edge function.
    This is the only stack the pipeline deploys.
- The CDK project follows the layout the company already uses
  in the `aircury/implementations` projects:
  a single `index.ts` holding the constants, the stack classes,
  and the `App` wiring at the end of the file,
  with `ENVIRONMENT` and `APP_NAME` read from the environment
  and used to name both the stacks and the resources.
  A `bin/` plus `lib/` split was rejected
  so that an engineer moving between Aircury CDK projects
  finds the same shape in each of them.
- **The pipeline is scoped to `eu-west-1` alone.**
  It deploys the site stack and nothing else,
  so the role it assumes needs no access in `us-east-1`:
  the certificate stack is an operator's one-off,
  and the cross-region reference is resolved
  by a resource inside the `eu-west-1` stack under its own role.
- **The deployment identity stays outside CDK.**
  The OIDC provider and the role GitHub Actions assumes
  are created and maintained by hand in the AWS account,
  because account-level identity is owned by whoever administers the account
  rather than by this repository.
  `infra/README.md` documents the exact trust and permission policies
  the role must carry.
- **Certificate validation and the staging DNS record are manual, one-off steps.**
  Without a Route 53 zone, CDK cannot write the validation record,
  so certificate creation blocks until an operator adds the CNAME
  in the external DNS zone.
  Isolating the certificate in its own stack keeps that wait
  out of the deployment pipeline entirely.
  The alternative — delegating a `staging.elemwave.com` sub-zone to Route 53 —
  is rejected as more moving parts than the team wants.
  It is reopened when the staging record or the certificate's validation record
  needs changing more than once in a year.
- Access is restricted by **HTTP basic authentication in a CloudFront Function**
  on the viewer-request event.
  The same function rewrites extension-less paths to their `index.html`,
  which a static S3 origin cannot do on its own.
  The credentials are injected at synth time from the environment
  and never committed.
  **Parameter Store owns them** (`/elemwave/website/staging/basic-auth/*`,
  `SecureString`), and the pipeline reads them with the AWS CLI
  before invoking the CDK,
  which keeps AWS as the single place where they are administered
  and leaves the repository with no secrets of its own.
  Reading them from the CDK app itself was rejected:
  `valueForStringParameter` resolves at deployment time,
  while the function code needs the real value during synthesis.
  Trade-off: the rendered function code holds the credentials in clear text
  and is readable by anyone with read access to the AWS account.
  This keeps out crawlers and casual visitors;
  it is not a strong access control, and it is not treated as one.
- Every response carries `X-Robots-Tag: noindex, nofollow`
  through a response headers policy,
  so an accidental link never puts staging in a search index.
- **Content is uploaded by the pipeline, not by the stack.**
  `BucketDeployment` was rejected:
  it packages the whole site as a CDK asset and runs a Lambda for every publish,
  and it makes per-prefix cache headers awkward.
  The workflow instead runs three `aws s3 sync` passes by prefix, none of which deletes,
  followed by a CloudFront `/*` invalidation:
  hashed `_next/static` assets as immutable for a year;
  public `images/` cached by browsers for one day and by the site's cache until invalidation;
  page documents and remaining objects revalidated by browsers
  (`max-age=0, must-revalidate`) and kept by the site's cache via `s-maxage`
  until invalidation.
  A delete-only `aws s3 sync --delete --size-only` pass follows the invalidation,
  sparing `_next/static`, and removes what the new publication does not hold.
  The removal runs after the first invalidation so that a page still served never names a file already gone,
  but an edge can fetch a file in the moment before it is deleted and keep it for the cache's lifetime.
  So when the pass deleted anything (its log holds a `delete:` line),
  a second `/*` invalidation, waited for, follows it before the live site is observed.
  `/*` rather than the deleted paths keeps a second hand-made reader of the log's file names out of the workflow.
- The bucket name is **deterministic** (`elemwave-staging-site-<account>`)
  so that the hand-made deploy role can be granted access to it
  before the bucket exists.
- GitHub Actions authenticates through **OIDC**, with no stored AWS keys.
  The role's trust policy is pinned to the `staging` branch of this repository.
  Production uses the same design, the same role and the same workflow from `main`
  ([Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md)).
- **A deployment runs only after CI passes.**
  The deploy workflow has no push trigger;
  the last CI job on a `staging` push dispatches it
  against the `staging` ref with the verified commit SHA,
  mirroring how `boards` releases `main`.
  On-demand use of the same workflow is gated the same way: a named revision
  must be on the dispatched branch and must have passed the required checks
  ([Publish production from `main` on the staging design](/specs/decisions/production-on-s3-and-cloudfront.md)).
  A `workflow_run` trigger was rejected:
  it runs in the context of the default branch,
  so its OIDC subject would no longer match the branch-pinned trust policy.
- The pipeline deploys the site stack on every run rather than only on infra changes.
  A no-op CloudFormation deployment is cheap,
  and it guarantees infrastructure and content never drift apart.

## Consequences

- The staging credentials sit in clear text in the rendered CloudFront Function, readable by anyone with read access to the AWS account. The access control keeps out crawlers and casual visitors and is not a strong one. This is reopened when staging has to hold content that must be kept from more than crawlers and casual visitors, or someone outside the team is found to have read access to the account.
- Certificate validation and the staging DNS record stay manual, one-off operator steps, because the DNS zone is outside AWS. This is reopened when the `elemwave.com` zone moves into Route 53, or one of these steps has to be repeated more than once in a year.
- The deployment role and OIDC provider are maintained by hand in the AWS account, and `infra/README.md` must keep documenting the policies the role needs. This is reopened when the role or the provider is found to differ from the policies `infra/README.md` documents.
- The site can hold no server-side behaviour: no API routes, server actions or request-time rendering, because it is a static export. This is reopened when a feature needs request-time behaviour that no third-party service can provide.
- Content publication lives in the workflow, not the stack, so its per-prefix cache rules and invalidation must be kept in step with the stack by hand. This is reopened when a publication serves a stale or wrongly cached object because the two fell out of step.
- Every pipeline run deploys the site stack, a cheap no-op when nothing changed.
- A deployment can only follow a passing CI run, and an on-demand run is gated the same way.
