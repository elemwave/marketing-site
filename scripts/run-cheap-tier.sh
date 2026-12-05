#!/bin/sh
#
# The gate's cheap tier on its own, as `make cheap-tier` runs it.
#
# The prepare tier runs first, because the cheap stages read its images and
# dependencies, then every stage scripts/lib/ci-stages.sh puts in the cheap
# tier, in parallel, over the whole tree. Every failure is reported together,
# as the gate reports it. Nothing from the verify tier runs: no test suite, no
# static export, no service and no browser.
#
# It reads the same declaration as `make ci`, so a stage added to the cheap
# tier joins both. It is a quick look over the whole tree, never a verdict:
# only scripts/run-ci-gate.sh gives one.
#
# Judge it by its own exit status: piping its output reports the pipe's.
#
# Usage: scripts/run-cheap-tier.sh
set -u

root="$(cd "$(dirname "$0")/.." && pwd)" || exit 1
cd "$root" || exit 1

. "$root/scripts/lib/ci-stages.sh"
. "$root/scripts/lib/ci-gate.sh"

ci_gate_runner() {
    make --no-print-directory "$1"
}

LOG_DIR="$(mktemp -d)" || exit 1
printf 'Stage logs: %s\n' "$LOG_DIR"

ci_gate_run_cheap
status=$?

printf 'Stage logs: %s\n' "$LOG_DIR"
exit "$status"
