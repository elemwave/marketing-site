# syntax=docker/dockerfile:1

# Development image for the Elemwave marketing app (projects/marketing/).
# Build context is the repository root; the app is nested under projects/marketing/.
#
# There is no production stage: the site is a static export served from S3 and
# CloudFront (see specs/decisions/staging-on-s3-and-cloudfront.md), so nothing runs a Next.js server.

# The tools image the gate's static checks run in: ShellCheck for the tracked shell
# scripts (make lint-shell) and actionlint for the workflows (make lint-workflows),
# which hands every inline `run:` script to the ShellCheck on the same PATH.
# Each is held to one exact Alpine package, revision included, so a cached and a
# from-scratch build install the same tool; a version change moves findings, so
# it is made here on purpose. The packages are fetched when the image is built,
# never when a check runs. Only those two targets build it (the Compose `tools`
# service, profile `checks`), so no other job pays for it. This stage comes
# before `base`, so a build that names no target still produces `base`.
FROM public.ecr.aws/docker/library/alpine:3.25 AS tools
RUN apk add --no-cache shellcheck=0.11.0-r2 actionlint=1.7.12-r3 \
    && shellcheck --version && actionlint --version

FROM public.ecr.aws/docker/library/node:26-alpine AS base
WORKDIR /app
