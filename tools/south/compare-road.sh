#!/bin/bash
# Run in each worktree. Keep tolerances unchanged and emit full probe coordinates.
set -eu
file=$(mktemp scripts/probe-XXXXXX.ts)
trap 'unlink "$file"' EXIT
python "$(dirname "$0")/probe.py" >"$file"
node_modules/.bin/esbuild "$file" --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/"$1".mjs --log-level=warning
bundle=$1
shift
if [ "$#" = 0 ];then set -- airport airport-up misaki-wakayamako misaki-wakayamako-up izumisano-misaki izumisano-misaki-up;fi
node node_modules/.cache/"$bundle".mjs "$@"
