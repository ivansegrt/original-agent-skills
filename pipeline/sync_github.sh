#!/usr/bin/env bash
# Push the refreshed catalog to main of ivansegrt/original-agent-skills (approved by Ivan, 11 Dec 2026).
# Run only after refresh.py reported "changed": true. Needs the repo attached to the session (push access).
# Clones the latest main fresh each run and only replaces the generated catalog files listed below.
# README.md and any other hand-edited file are never touched.
# Never pushes another branch: if the push is refused it exits non-zero so the run can tell Ivan.
set -euo pipefail
CAT=/mnt/project-files/catalog
DIR=$(mktemp -d /tmp/oas-XXXXXX)
# Always -b main: the repo's default branch is not main.
(cd / && git clone -q --depth 1 -b main https://github.com/ivansegrt/original-agent-skills "$DIR/repo")
# Safety: never overwrite page code that differs on main in more than its data (e.g. a merged PR not yet in the project copy).
if ! cmp -s "$DIR/repo/pipeline/page_logic.js" "$CAT/pipeline/page_logic.js"; then
  echo "github: main's pipeline/page_logic.js differs from the project copy; not pushing (sync the page code first)"; exit 1
fi
R="$DIR/repo"
cp "$CAT"/index.html "$CAT"/items.json "$CAT"/items-by-technology.md "$CAT"/repo-list.md "$CAT"/CHANGELOG.md "$R"/
mkdir -p "$R/sem" "$R/details" "$R/pipeline"
cp "$CAT/sem/vectors.txt" "$R/sem/vectors.txt"
rm -f "$R"/details/*.json
cp "$CAT"/details/*.json "$R/details/"
for f in state.json refresh.py extract.py tag.py embed.mjs page_logic.js sync_github.sh scan_trending.py add_repos.py scan_skip.json; do
  [ -f "$CAT/pipeline/$f" ] && cp "$CAT/pipeline/$f" "$R/pipeline/$f"
done
cd "$R"
git add -A index.html items.json items-by-technology.md repo-list.md CHANGELOG.md sem/vectors.txt details pipeline
if git diff --cached --quiet; then echo "github: nothing to commit"; exit 0; fi
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "Daily catalog update $(date -u +%F)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
push(){ git -c push.negotiate=true push -q origin HEAD:main; }
if push || { git fetch -q --depth=50 origin +refs/heads/main:refs/remotes/origin/main && git rebase -q origin/main && push; }; then
  echo "github: pushed $(git rev-parse --short HEAD) to main"
else
  echo "github: PUSH REFUSED"; exit 1
fi
