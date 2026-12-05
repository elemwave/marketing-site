#!/bin/sh
#
# Decide whether npm may keep its downloads in the shared package cache an
# Overboards worker names, and print the project's own directory there.
#
# OVERBOARDS_PACKAGE_CACHE_DIR names the worker's root (`/workspace/.cache` on
# a remote worker). The project keeps its cache in one directory of its own,
# `<root>/elemwave-marketing-npm`, so other projects can share the root.
#
# - Unset or empty: prints nothing and exits 0, so every install runs as
#   before, with a cache discarded when its container ends.
# - Otherwise: creates the project's directory and checks it can be written,
#   by trying, and prints its path on stdout.
# - Where it cannot be created or written: prints nothing on stdout and one
#   line on stderr, and still exits 0. A cache is never worth a failed run.
#
# The Makefile runs it once per make command; the red-run launchers run it
# once per volume fill.
#
# POSIX sh only, so it runs in the Node image and in the gate's tests.
#
# Usage: sh scripts/package-cache-dir.sh
set -u

root="${OVERBOARDS_PACKAGE_CACHE_DIR:-}"
[ -n "$root" ] || exit 0

dir="$root/elemwave-marketing-npm"
if mkdir -p "$dir" 2>/dev/null && [ -w "$dir" ]; then
    printf '%s\n' "$dir"
else
    printf 'Package cache root %s cannot be written: the shared package cache is not used.\n' "$root" >&2
fi
exit 0
