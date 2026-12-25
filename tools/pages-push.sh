#!/bin/sh
# puts the newest finished version online: source to main, the built game to gh-pages (GitHub Pages serves that branch)
set -e; cd "$(dirname "$0")/.."
V=$(grep -o "VER = '[^']*'" src/core/version.ts | head -1 | cut -d"'" -f2); F=builds/TankNite-v$V.html
[ -f "$F" ] || { echo "run tools/release.sh first"; exit 1; }
git push origin HEAD:main; git push origin "v$V" 2>/dev/null || true
W=$(mktemp -d); trap 'git worktree remove --force "$W" 2>/dev/null; rm -rf "$W"' EXIT; rmdir "$W"
if git fetch -q origin gh-pages 2>/dev/null; then git worktree add -q --detach "$W" origin/gh-pages; else git worktree add -q --detach "$W" HEAD; (cd "$W"; git checkout -q --orphan pages-new; git rm -rqf .); fi
cp "$F" "$W/index.html"; cp dist/signin.js "$W/signin.js"; printf '{"v":"%s"}' "$V" > "$W/version.json"; touch "$W/.nojekyll"; cd "$W"; git add -A; git commit -qm "v$V" || { echo "already online"; exit 0; }; git push origin HEAD:gh-pages; echo "v$V is on its way online"
