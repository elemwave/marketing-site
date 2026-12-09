#!/bin/sh
#
# The workflow lint: actionlint over the repository's GitHub workflows. It hands
# every inline `run:` script to the ShellCheck in the same image, so the shell in
# a workflow is judged like the shell scripts (check-shell-scripts.sh), and checks
# the workflow itself: its expressions, contexts, job dependencies and runner
# labels. make lint-workflows runs it, and the gate's cheap tier with it.
#
# Usage: check-workflows.sh [<path>...]
#   no paths: every tracked workflow file, a .yml or .yaml file directly under
#             .github/workflows/ (all GitHub reads), found from the tracked files
#             when it runs, so no list exists to forget
#   paths:    those of them that are workflow files, tracked or not (work in
#             progress); anything else is skipped or left out
#
# It runs in the Compose `tools` service, built on first use, and writes nothing
# to the tree. A finding of actionlint's own is fixed in the workflow; a
# deliberate shell choice in an inline script is excused by one
# `# shellcheck disable=SCnnnn` directive naming the rule, inside the script
# directly above the line, with its reason on the same line.
# scripts/lib/static-check.sh holds what this shares with the shell analysis and
# the editor conventions check, its exit statuses included: 0 clean, 1 a finding,
# 2 could not run.

STATIC_CHECK_NAME='Workflow lint'
STATIC_CHECK_KIND='workflow file'
STATIC_CHECK_VERB='lint'
STATIC_CHECK_DONE='linted'
STATIC_CHECK_FIX="A deliberate shell choice is excused by one \`# shellcheck disable=SCnnnn\` directive naming the one rule, directly above the line it excuses, with its reason on the same line."

# A `case` `*` crosses `/`, so a file in a directory below the workflows is
# refused before the pattern that accepts a workflow file.
static_check_keeps() {
    case "$1" in
        .github/workflows/*/*) return 1 ;;
        .github/workflows/*.yml | .github/workflows/*.yaml) return 0 ;;
        *) return 1 ;;
    esac
}

# actionlint reads no configuration file from the tree (its own -config-file is
# pointed at an empty one), so no .github/actionlint.yaml or .yml can ignore a
# finding for the workflows, as the shell analysis reads no .shellcheckrc.
static_check_tool() {
    static_check_in_container actionlint -config-file /dev/null -- "$@"
}

static_check_lib="$(dirname -- "$0")/lib/static-check.sh"
if ! [ -f "$static_check_lib" ]; then
    printf '%s: %s is missing, so nothing was verified.\n' "$STATIC_CHECK_NAME" "$static_check_lib" >&2
    exit 2
fi
# shellcheck source=lib/static-check.sh
. "$static_check_lib"
static_check_main "$@"
