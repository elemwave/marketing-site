#!/bin/sh
# shellcheck shell=sh
#
# Decide whether a named revision may be published to the environment the
# dispatched branch selected. Allow only when the revision is a 40-character
# hexadecimal object name reachable from that branch's current tip. Whether
# the revision's CI passed is decided only by the push run that the step
# "Resolve the CI run that checked this revision" in
# .github/workflows/deploy.yml judges; this guard reads no CI verdict.
# Fetching objects is not checking them out.
#
# Usage: scripts/verify-publishable-revision.sh <revision> <branch>
set -u

refuse() {
    printf '::error title=%s::%s\n' "$1" "$2"
    exit 1
}

if [ "$#" -ne 2 ]; then
    refuse "Invalid arguments" "Usage: scripts/verify-publishable-revision.sh <revision> <branch>"
fi

revision=$1
branch=$2

case "$revision" in
    ''|*[!0-9a-fA-F]*)
        refuse "Not a revision" "The named revision must be a 40-character hexadecimal object name."
        ;;
esac
if [ "${#revision}" -ne 40 ]; then
    refuse "Not a revision" "The named revision must be a 40-character hexadecimal object name."
fi

if ! git fetch origin "$branch"; then
    refuse "Revision is not on the branch" "Could not fetch branch $branch."
fi
if ! git fetch origin "$revision"; then
    refuse "Revision is not on the branch" "Could not fetch revision $revision."
fi

if ! git merge-base --is-ancestor "$revision" "origin/$branch"; then
    refuse "Revision is not on the branch" "$revision is not reachable from $branch."
fi

exit 0
