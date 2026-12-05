#!/bin/bash
# Deploy the committed HEAD to production as one archive upload.
#
# Why: `vercel deploy` uploads files one by one, and the free plan allows
# 5,000 uploads a day. `--archive=tgz` uploads one file, but it ignores
# .vercelignore, so this deploys a clean `git archive` of HEAD with the
# ignored paths removed. Uncommitted changes are never deployed.
#
#   scripts/deploy.sh            # production
set -euo pipefail
repo=$(git rev-parse --show-toplevel)
cd "$repo"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git archive HEAD | tar -x -C "$work"
git ls-files -ci --exclude-from=.vercelignore | while read -r file; do rm -f "$work/$file"; done
rm -rf "$work/scripts" "$work/data"
mkdir -p "$work/.vercel" && cp .vercel/project.json "$work/.vercel/"
echo "Deploying $(git rev-parse --short HEAD): $(find "$work" -type f | wc -l | tr -d ' ') files, $(du -sh "$work" | cut -f1)"
cd "$work" && vercel deploy --prod --yes --archive=tgz
