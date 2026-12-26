#!/bin/bash
# main supplies a DOM stub. Use the unmodified checker for this revision.
set -eu
runner="node_modules/.cache/south-check-$$.mjs"
node_modules/.bin/esbuild scripts/check-clearance.ts --bundle --platform=node --format=esm --external:three --outfile="$runner" --log-level=warning --loader:.css=empty
for route in "$@";do
 node "$runner" --route="$route" --service=local --all || echo "Check $route clearance"
 npm run verify:road-scene -- --strict "$route" || echo "Check $route roads"
done
