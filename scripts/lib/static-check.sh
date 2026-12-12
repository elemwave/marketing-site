# shellcheck shell=sh
#
# What the three static checks share: the shell analysis (scripts/check-shell-scripts.sh,
# make lint-shell), the workflow lint (scripts/check-workflows.sh, make lint-workflows)
# and the editor conventions check (scripts/check-editorconfig.sh, make lint-editorconfig).
#
# Each check finds its files from the tracked files when none is named, so no
# list exists to forget, and runs its tool in the Compose `tools` service, which
# reads the working tree at /repo and writes nothing to it. A check sourcing this
# file sets STATIC_CHECK_NAME, STATIC_CHECK_KIND, STATIC_CHECK_VERB and
# STATIC_CHECK_DONE, defines static_check_keeps <path below the root> (whether a
# file is one of its kind) and static_check_tool <files...> (its tool, through
# static_check_in_container), and then calls static_check_main "$@". Two names are
# optional: STATIC_CHECK_FIX, the sentence printed after "fix the findings above."
# on a finding, and STATIC_CHECK_REFUSE_DASH, which, set, refuses with status 2 any
# named path beginning with a dash, from the arguments or CHECK_FILES alike, before
# any is resolved or any image built.
#
# Exit statuses, the same for every check:
#   0  no finding, or none of the named paths is of the check's kind
#   1  at least one finding
#   2  the check could not run, or found nothing to check, so nothing was verified
#
# Files are named as the wrapper's own arguments, each one name. With none, a
# non-blank CHECK_FILES names them instead (make sets it only from a FILES on its
# own command line): xargs splits it, so whitespace separates names, quotes keep
# a space inside one, and nothing in it is expanded or run.
#
# POSIX sh, like the gate's other scripts. Sourcing this file defines functions
# and runs nothing.

static_check_tmp=""

static_check_cleanup() {
    [ -z "$static_check_tmp" ] || rm -rf "$static_check_tmp"
}

static_check_could_not_run() {
    printf '%s: %s, so nothing was verified.\n' "$STATIC_CHECK_NAME" "$1" >&2
    exit 2
}

static_check_skip() {
    printf 'Skipping %s: %s.\n' "$1" "$2"
}

# The tool's own status 1 becomes 41 and any other failure 42, inside the
# container, so a failure of Compose itself (which can also exit 1) is never
# read as a finding: only the tool can produce 41.
static_check_in_container() {
    docker compose --profile checks run --rm --no-deps -T tools sh -c \
        '"$@"; status=$?; case $status in 0) exit 0 ;; 1) exit 41 ;; *) exit 42 ;; esac' \
        static-check "$@" </dev/null
}

static_check_main() {
    unset CDPATH
    static_check_tmp="$(mktemp -d "${TMPDIR:-/tmp}/static-check.XXXXXX")" \
        || static_check_could_not_run 'no temporary directory could be made'
    trap static_check_cleanup EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM

    static_check_script_dir="$(cd -P -- "$(dirname -- "$0")" && pwd -P)" \
        || static_check_could_not_run 'the check could not find its own directory'
    if ! (cd -- "$static_check_script_dir" && git rev-parse --show-toplevel) \
        >"$static_check_tmp/root" 2>"$static_check_tmp/root-errors"; then
        sed 's/^/  /' "$static_check_tmp/root-errors" >&2
        static_check_could_not_run 'the repository root could not be found'
    fi
    static_check_root="$(cd -P -- "$(cat "$static_check_tmp/root")" && pwd -P)" \
        || static_check_could_not_run 'the repository root could not be entered'

    if [ "$#" -eq 0 ] && [ -n "$(printf '%s' "${CHECK_FILES:-}" | tr -d ' \t\n')" ]; then
        if ! printf '%s\n' "$CHECK_FILES" | xargs -n1 printf '%s\n' >"$static_check_tmp/named"; then
            static_check_could_not_run 'the files named in FILES could not be read (an unmatched quote?)'
        fi
        while IFS= read -r static_check_line; do
            set -- "$@" "$static_check_line"
        done <"$static_check_tmp/named"
    fi

    if [ -n "${STATIC_CHECK_REFUSE_DASH:-}" ]; then
        for static_check_path in "$@"; do
            case "$static_check_path" in
                -*) static_check_could_not_run 'a named path begins with a dash and would be read as an option' ;;
            esac
        done
    fi

    : >"$static_check_tmp/files"
    if [ "$#" -gt 0 ]; then
        static_check_named "$@"
        cd -- "$static_check_root" || static_check_could_not_run 'the repository root could not be entered'
        static_check_keep_kind
        if [ ! -s "$static_check_tmp/kept" ]; then
            printf '%s: none of the named paths is a %s, so there is nothing to %s.\n' \
                "$STATIC_CHECK_NAME" "$STATIC_CHECK_KIND" "$STATIC_CHECK_VERB"
            exit 0
        fi
    else
        cd -- "$static_check_root" || static_check_could_not_run 'the repository root could not be entered'
        static_check_tracked
        static_check_keep_kind
        if [ ! -s "$static_check_tmp/kept" ]; then
            printf '%s: no tracked %s found. Refusing to pass vacuously, so nothing was verified.\n' \
                "$STATIC_CHECK_NAME" "$STATIC_CHECK_KIND" >&2
            exit 2
        fi
    fi

    set --
    while IFS= read -r static_check_line; do
        set -- "$@" "$static_check_line"
    done <"$static_check_tmp/kept"

    if ! docker compose --profile checks build tools; then
        static_check_could_not_run 'the tools image could not be built'
    fi
    static_check_tool "$@"
    static_check_status=$?
    case "$static_check_status" in
        0)
            printf '%s: %s file(s) %s, no finding.\n' "$STATIC_CHECK_NAME" "$#" "$STATIC_CHECK_DONE"
            exit 0
            ;;
        41)
            printf '%s: fix the findings above.%s\n' "$STATIC_CHECK_NAME" "${STATIC_CHECK_FIX:+ $STATIC_CHECK_FIX}" >&2
            exit 1
            ;;
        *)
            static_check_could_not_run "the tool could not run (exit $static_check_status)"
            ;;
    esac
}

# Each named path, as its path below the repository root, into the files list;
# a path that is not a regular file, or lies outside the working tree, is
# skipped with the reason. A name holding a line break is refused, as the
# tracked route refuses one: the list holds one name a line, so it would be
# read as two other files.
static_check_named() {
    for static_check_path in "$@"; do
        case "$static_check_path" in
            *'
'*)
                static_check_could_not_run 'a named path holds a line break, which the check cannot pass on'
                ;;
        esac
        if [ ! -f "$static_check_path" ]; then
            static_check_skip "$static_check_path" 'not a regular file (missing, or a directory)'
            continue
        fi
        case "$static_check_path" in
            */*)
                static_check_dir="${static_check_path%/*}"
                static_check_base="${static_check_path##*/}"
                [ -n "$static_check_dir" ] || static_check_dir=/
                ;;
            *)
                static_check_dir=.
                static_check_base="$static_check_path"
                ;;
        esac
        static_check_dir="$(cd -P -- "$static_check_dir" && pwd -P)" || {
            static_check_skip "$static_check_path" 'its directory could not be entered'
            continue
        }
        case "$static_check_dir/" in
            "$static_check_root"/*)
                static_check_relative="${static_check_dir#"$static_check_root"}"
                static_check_relative="${static_check_relative#/}"
                printf '%s\n' "${static_check_relative:+$static_check_relative/}$static_check_base" \
                    >>"$static_check_tmp/files"
                ;;
            *)
                static_check_skip "$static_check_path" 'outside the working tree, which is all the tools image can read'
                ;;
        esac
    done
}

# Every tracked entry that is a regular file in the working tree, into the files
# list. Neither the listing nor its status passes through a pipeline, so a failed
# listing is never read as an empty tree.
static_check_tracked() {
    if ! git ls-files -z >"$static_check_tmp/tracked" 2>"$static_check_tmp/tracked-errors"; then
        sed 's/^/  /' "$static_check_tmp/tracked-errors" >&2
        static_check_could_not_run 'the tracked files could not be listed'
    fi
    tr '\0' '\n' <"$static_check_tmp/tracked" >"$static_check_tmp/tracked-lines"
    if [ "$(tr -cd '\0' <"$static_check_tmp/tracked" | wc -c)" -ne "$(grep -c '' "$static_check_tmp/tracked-lines")" ]; then
        static_check_could_not_run 'a tracked file name holds a line break, which the check cannot pass on'
    fi
    while IFS= read -r static_check_line; do
        [ -f "./$static_check_line" ] && printf '%s\n' "$static_check_line"
    done <"$static_check_tmp/tracked-lines" >"$static_check_tmp/files"
}

static_check_keep_kind() {
    while IFS= read -r static_check_line; do
        if static_check_keeps "$static_check_line"; then
            printf '%s\n' "$static_check_line"
        fi
    done <"$static_check_tmp/files" >"$static_check_tmp/kept"
}
