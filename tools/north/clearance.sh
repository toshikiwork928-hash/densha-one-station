#!/bin/sh
# Existing clearance script's fake document lacks the image constructor Three needs.
set -eu
dest=node_modules/.cache/north-clearance.mjs
node_modules/.bin/esbuild scripts/check-clearance.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=$dest
sed -i 's/globalThis.document = { createElement: () => canvas()/globalThis.document = { createElementNS: () => sink, createElement: () => canvas()/' "$dest"
sed -i "s/env: null,/env: {fog:{color:0}},/" "$dest"
for name in namba namba-up; do
  node "$dest" --route="$name" --service=local --all || test "$?" = 1
done
