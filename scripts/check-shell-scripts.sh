#!/bin/sh
#
# The shell analysis: ShellCheck over the repository's shell scripts, at its
# default severity, reading no .shellcheckrc (so no rc file can excuse a rule
# for a whole script or the repository, as actionlint's own ShellCheck run
# already does), following each sourced file from the sourcing script's own
# directory. make lint-shell runs it, and the gate's cheap tier with it.
#
# Usage: check-shell-scripts.sh [<path>...]
#   no paths: every tracked file whose name ends in .sh or whose first line is a
#             #! line naming sh, bash, dash or ksh, found from the tracked files
#             when it runs, so no list exists to forget
#   paths:    those of them that are shell scripts by the same test, tracked or
#             not (work in progress); anything else is skipped or left out
#
# It runs in the Compose `tools` service, built on first use, and writes nothing
# to the tree. A deliberate exception is one `# shellcheck disable=SCnnnn`
# directive naming the rule, directly above the line it excuses, with its reason
# on the same line. scripts/lib/static-check.sh holds what this shares with the
# workflow lint and the editor conventions check, its exit statuses included:
# 0 clean, 1 a finding, 2 could not run.

STATIC_CHECK_NAME='Shell script analysis'
STATIC_CHECK_KIND='shell script'
STATIC_CHECK_VERB='analyse'
STATIC_CHECK_DONE='analysed'
STATIC_CHECK_FIX="A deliberate shell choice is excused by one \`# shellcheck disable=SCnnnn\` directive naming the one rule, directly above the line it excuses, with its reason on the same line."

static_check_keeps() {
    case "$1" in
        *.sh) return 0 ;;
    esac
    static_check_first=''
    { IFS= read -r static_check_first || :; } <"./$1" 2>/dev/null
    case "$static_check_first" in
        '#!'*) ;;
        *) return 1 ;;
    esac
    printf '%s\n' "$static_check_first" | grep -Eq '^#!(.*[/[:space:]])?(sh|bash|dash|ksh)([[:space:]]|$)'
}

static_check_tool() {
    static_check_in_container shellcheck --norc --external-sources --source-path=SCRIPTDIR -- "$@"
}

static_check_lib="$(dirname -- "$0")/lib/static-check.sh"
if ! [ -f "$static_check_lib" ]; then
    printf '%s: %s is missing, so nothing was verified.\n' "$STATIC_CHECK_NAME" "$static_check_lib" >&2
    exit 2
fi
# shellcheck source=lib/static-check.sh
. "$static_check_lib"
static_check_main "$@"
