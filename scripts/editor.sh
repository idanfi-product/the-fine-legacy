#!/bin/sh
# Open the map editor on this game's rooms:
#   http://127.0.0.1:8766/tools/editor/index.html?project=yard
# Needs a checkout of adventurer with its packages installed (npm ci).
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
export ADVENTURER="${ADVENTURER:-$HERE/../../adventurer}"
cd "$ADVENTURER"
exec node node_modules/vite/bin/vite.js --configLoader runner --config "$HERE/editor.config.mjs"
