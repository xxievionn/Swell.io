#!/bin/sh
# checks the version against the changelog, type-checks, builds one self-contained file, keeps a copy of every version
set -e; cd "$(dirname "$0")/.."; mkdir -p builds
V=$(grep -o "VER = '[^']*'" src/core/version.ts | head -1 | cut -d"'" -f2); C=$(grep -m1 -o "^## v[0-9.]*" CHANGELOG.md | cut -c5-)
[ "$V" = "$C" ] || { echo "VER $V but newest changelog entry is $C"; exit 1; }
grep -rq PLACEHOLDER src && { echo "PLACEHOLDER left in source"; exit 1; }
npx tsc
npx vite build --logLevel error
node tools/classic.mjs
node tools/signin.mjs
grep -q '<script type="module"' dist/index.html && { echo 'still a module script'; exit 1; }
O=builds/TankNite-v$V.html
[ -f "$O" ] && ! cmp -s dist/index.html "$O" && { echo "v$V was already released with different contents"; exit 1; }
cp dist/index.html "$O"; cp CHANGELOG.md builds/; git add -A; git commit -qm "v$V" || true; git tag -f "v$V" >/dev/null 2>&1; echo "released v$V $(wc -c < dist/index.html) bytes"
