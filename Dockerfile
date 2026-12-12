# syntax=docker/dockerfile:1

# Development image for the Elemwave marketing app (projects/marketing/).
# Build context is the repository root; the app is nested under projects/marketing/.
#
# There is no production stage: the site is a static export served from S3 and
# CloudFront (see specs/decisions/staging-on-s3-and-cloudfront.md), so nothing runs a Next.js server.

# The tools image the gate's three static checks run in: ShellCheck for the
# tracked shell scripts (make lint-shell), actionlint for the workflows
# (make lint-workflows), which hands every inline `run:` script to the ShellCheck
# on the same PATH, and editorconfig-checker for every tracked file against
# .editorconfig (make lint-editorconfig). ShellCheck and actionlint are each held
# to one exact Alpine package, revision included, so a cached and a from-scratch
# build install the same tool; a version change moves findings, so it is made
# here on purpose. Everything is fetched when the image is built, never when a
# check runs. Only those three targets build it (the Compose `tools` service,
# profile `checks`), so no other job pays for it. This stage comes before
# `base`, so a build that names no target still produces `base`.
FROM public.ecr.aws/docker/library/alpine:3.25 AS tools
RUN apk add --no-cache shellcheck=0.11.0-r2 actionlint=1.7.12-r3 \
    && shellcheck --version && actionlint --version

# editorconfig-checker is not an Alpine package like the two above: Alpine 3.25
# packages only 3.0.3-r16, a major version behind the 4.0.2 the published
# standard's reference project pins. So one release is fetched instead, decided
# by the SHA-256 of each architecture's archive as the release's checksums.txt
# records it. The download comes from the release download address, never the
# API; each attempt ends after 30 seconds without data (BusyBox wget has no
# retry option), and the third failed attempt fails the build, naming the
# checker, as does a checksum or an installed version that differs.
ARG EDITORCONFIG_CHECKER_VERSION=4.0.2
ARG EDITORCONFIG_CHECKER_SHA256_AMD64=44efaef3ed14c6ab52eb87481d78e5e5c204796dccf26e2f4598a61ba17f8003
ARG EDITORCONFIG_CHECKER_SHA256_ARM64=abad76da8c9950fdc2a314bcd66969172aa823e9c595fa7e3a389a91e34d025e
RUN set -eu; \
    fail() { echo "editorconfig-checker: $*" >&2; exit 1; }; \
    case "$(uname -m)" in \
      x86_64) arch=amd64; checksum="$EDITORCONFIG_CHECKER_SHA256_AMD64" ;; \
      aarch64) arch=arm64; checksum="$EDITORCONFIG_CHECKER_SHA256_ARM64" ;; \
      *) fail "the architecture $(uname -m) is not supported; only amd64 and arm64 have a recorded checksum" ;; \
    esac; \
    archive="editorconfig-checker-linux-${arch}.tar.gz"; \
    work="$(mktemp -d)"; \
    attempt=1; \
    until wget -q -T 30 -O "$work/$archive" "https://github.com/editorconfig-checker/editorconfig-checker/releases/download/v${EDITORCONFIG_CHECKER_VERSION}/${archive}"; do \
      [ "$attempt" -lt 3 ] || fail "the download of ${archive} for v${EDITORCONFIG_CHECKER_VERSION} failed after 3 attempts"; \
      attempt=$((attempt + 1)); \
    done; \
    echo "${checksum}  $work/$archive" | sha256sum -c - >/dev/null 2>&1 \
      || fail "the SHA-256 of ${archive} does not match the one recorded for ${arch}: $(sha256sum "$work/$archive" | cut -d ' ' -f 1)"; \
    mkdir "$work/unpacked"; \
    tar -xzf "$work/$archive" -C "$work/unpacked" || fail "${archive} cannot be unpacked"; \
    executables="$(find "$work/unpacked" -type f -perm /111 | wc -l)"; \
    [ "$executables" -eq 1 ] && [ -f "$work/unpacked/editorconfig-checker" ] && [ -x "$work/unpacked/editorconfig-checker" ] \
      || fail "${archive} holds ${executables} executable files, not exactly the one editorconfig-checker"; \
    install -m 0755 "$work/unpacked/editorconfig-checker" /usr/local/bin/editorconfig-checker; \
    rm -rf "$work"; \
    [ "$(editorconfig-checker -version)" = "v${EDITORCONFIG_CHECKER_VERSION}" ] \
      || fail "the installed checker reports $(editorconfig-checker -version), not the pinned v${EDITORCONFIG_CHECKER_VERSION}"

FROM public.ecr.aws/docker/library/node:26-alpine AS base
WORKDIR /app
