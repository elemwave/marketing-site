#!/bin/sh
#
# Lays out the repository with the pinned Prettier, or checks its layout.
#
#   sh scripts/format-tree.sh --write   what `make format` and the gate run
#   sh scripts/format-tree.sh --check   what `make format-check` and CI run
#
# Prettier runs once over the whole tree. What it leaves alone is said only by
# .prettierignore and the root .gitignore, which Prettier reads itself, so no
# area or exclusion is named here.
#
# --write rewrites every file whose layout differs, then names each one, or
# says that it changed none, and exits 0: layout alone never fails it.
# Prettier 3.10.2 does not always reach its own layout in one pass, so it runs
# up to three, until one changes nothing. A file still changing on the third
# is a fault of the formatter: the script names it and exits 1.
#
# --check writes nothing, names each unformatted file and exits with
# Prettier's own status: 0 formatted, 1 unformatted, 2 unparsable.
#
# A --write that fails still names the files it rewrote before failing, under
# the same heading, so no change the gate makes goes unnamed.
#
# Either mode fails, saying why, when Prettier is not installed or a file
# cannot be parsed. Two runs over one checkout at once are not guarded.
#
# POSIX sh, run in the pinned Node image through `make`.

usage() {
    printf 'Usage: sh scripts/format-tree.sh --write | --check\n' >&2
    exit 2
}

[ "$#" -eq 1 ] || usage
case "$1" in
    --write | --check) mode="$1" ;;
    *) usage ;;
esac

cd "$(dirname "$0")/.." || exit 1

prettier=projects/marketing/node_modules/.bin/prettier
if [ ! -x "$prettier" ]; then
    printf 'Prettier is not installed in projects/marketing/node_modules: run make deps-workspace\n' >&2
    exit 1
fi

if [ "$mode" = --check ]; then
    exec "$prettier" --check .
fi

# Names the files this run has rewritten, once, at the end or before a failure:
# a run that rewrote files must say so whatever its exit status.
report() {
    [ -n "$1" ] || return 0
    files="$(printf '%s' "$1" | sort -u)"
    printf 'Formatted %s file(s):\n%s\n' "$(printf '%s\n' "$files" | wc -l | tr -d ' ')" "$files"
}

changed=''
for pass in 1 2 3; do
    # Prettier's own messages, an unparsable file's among them, reach stderr
    # untouched; stdout lists the files this pass rewrote. Prettier has written
    # every file it could parse by the time it fails, so those count too.
    listed="$("$prettier" --write --list-different .)"
    status=$?
    if [ "$status" -ne 0 ]; then
        report "$changed$listed"
        printf 'Formatting failed: Prettier exited %s.\n' "$status" >&2
        exit "$status"
    fi
    if [ -z "$listed" ]; then
        break
    fi
    if [ "$pass" = 3 ]; then
        report "$changed$listed"
        printf 'Prettier did not settle after 3 passes; still changing:\n%s\n' "$listed" >&2
        exit 1
    fi
    changed="$changed$listed
"
done

if [ -z "$changed" ]; then
    printf 'Formatter changed no file.\n'
    exit 0
fi

report "$changed"
