#!/bin/sh
#
# The editor conventions check: editorconfig-checker holds every tracked file to
# the root .editorconfig, above all the part of the repository no formatter
# reaches (the shell scripts, the Makefile, the Dockerfile, the workflows). Its
# configuration, .editorconfig-checker.json, pins the version, turns off the one
# rule the tree contradicts on purpose and the checker's own built-in exclusions,
# and names the generated and vendored files it leaves alone, each with its
# reason. make lint-editorconfig runs it,
# and the gate's cheap tier with it.
#
# Usage: check-editorconfig.sh [<path>...]
#   no paths: every tracked file, found from the tracked files when it runs, so
#             no list exists to forget; symbolic links aside, and binary files
#             and the named exclusions left to the checker
#   paths:    those of them that are regular files, tracked or not (work in
#             progress); a name beginning with a dash is refused, since the
#             checker would read it as an option
#
# It runs in the Compose `tools` service, built on first use with the checker
# fetched and verified then, so it fetches nothing itself and writes nothing to
# the tree. It is absolute: a finding is fixed in the file, and a generated or
# vendored file is answered by a named exclusion with its reason, never by a
# suppression. scripts/lib/static-check.sh holds what this shares with the shell
# analysis and the workflow lint, its exit statuses included: 0 clean, 1 a
# finding, 2 could not run.

STATIC_CHECK_NAME='Editor conventions'
STATIC_CHECK_KIND='file'
STATIC_CHECK_VERB='check'
STATIC_CHECK_DONE='handed to the checker'
STATIC_CHECK_FIX='A generated or vendored file is answered by a named exclusion with its reason in .editorconfig-checker.json, never by a suppression.'
STATIC_CHECK_REFUSE_DASH=1

# Every file the library hands over is a regular file; a symbolic link is left
# out, since it points at a file read on its own or at the vendored skills.
static_check_keeps() {
    [ ! -L "./$1" ]
}

# editorconfig-checker exits 1 for a configuration it refuses as well as for a
# finding, so only a status 1 whose last line is its verdict, `N errors found`,
# stays 1 (a finding); any other status 1 becomes 3, which the library reads as
# a check that could not run.
static_check_tool() {
    # shellcheck disable=SC2016 # the script is expanded by the tools container's own sh, not here
    static_check_in_container sh -c '
        output="$(editorconfig-checker -config .editorconfig-checker.json -no-color -- "$@" 2>&1)"
        status=$?
        [ -z "$output" ] || printf "%s\n" "$output"
        if [ "$status" -eq 1 ] && ! printf "%s\n" "$output" | tail -n 1 | grep -Eq "^[0-9]+ errors found$"; then
            exit 3
        fi
        exit "$status"
    ' editorconfig-checker "$@"
}

static_check_lib="$(dirname -- "$0")/lib/static-check.sh"
if ! [ -f "$static_check_lib" ]; then
    printf '%s: %s is missing, so nothing was verified.\n' "$STATIC_CHECK_NAME" "$static_check_lib" >&2
    exit 2
fi
# shellcheck source=lib/static-check.sh
. "$static_check_lib"
static_check_main "$@"
