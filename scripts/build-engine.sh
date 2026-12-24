#!/bin/sh
# Rebuild vendor/adventurer from a checkout of the engine.
#   scripts/build-engine.sh [path/to/adventurer]
# TSC can point at any TypeScript compiler; by default the engine's own is used.
set -eu
SRC="$(cd "${1:-$HOME/adventurer}" && pwd)"
OUT="$(cd "$(dirname "$0")/.." && pwd)/vendor/adventurer"
TSC="${TSC:-$SRC/node_modules/.bin/tsc}"
rm -rf "$OUT"
# Game.ts pulls in everything except the Pixi renderer, which this game replaces.
"$TSC" "$SRC/engine/Game.ts" --ignoreConfig --outDir "$OUT" --rootDir "$SRC/engine" \
  --target ES2022 --lib ES2022,DOM --module ESNext --moduleResolution bundler --strict \
  --noUncheckedIndexedAccess --verbatimModuleSyntax --skipLibCheck --removeComments
cat > "$OUT/README.md" <<R
Compiled from https://github.com/michabeeri/adventurer
commit $(git -C "$SRC" rev-parse HEAD)

Used with the owner's permission. Do not edit: run scripts/build-engine.sh.
R
