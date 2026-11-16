#!/bin/sh
# Written by map-init: Vercel's "ignored build step" (vercel.json, ignoreCommand).
# Vercel builds only when the newest commit's message contains [release].
# Exit 1 means build; exit 0 means skip. Refreshed by map-init --update.
message="${VERCEL_GIT_COMMIT_MESSAGE:-$(git log -1 --pretty=%B 2>/dev/null)}"
case "$message" in
  *"[release]"*)
    echo "Building: the newest commit says [release]."
    exit 1
    ;;
esac
echo "Skipped: the newest commit does not say [release], so nothing is built or charged."
exit 0
