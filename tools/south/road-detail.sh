#!/bin/bash
# Run in each checkout. Same road probes, retain all reported points for comparison.
set -eu
name=$(mktemp scripts/south-road-XXXXXX.ts)
trap 'unlink "$name"' EXIT
sed -e 's/holes.slice(0, 3)/holes/' -e 's/blocks.slice(0, 5)/blocks/' scripts/verify-road-scene.ts > "$name"
bundle="node_modules/.cache/$(basename "$name" .ts).mjs"
node_modules/.bin/esbuild "$name" --bundle --platform=node --format=esm --external:three --outfile="$bundle" --log-level=warning --loader:.css=empty
if [ "$#" = 0 ];then set -- izumisano-misaki izumisano-misaki-up misaki-wakayamako misaki-wakayamako-up airport airport-up;fi
node "$bundle" "$@"
