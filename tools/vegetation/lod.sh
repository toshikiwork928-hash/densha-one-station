#!/bin/bash
set -eu
file=node_modules/.cache/verify-vegetation-lod.mjs
node_modules/.bin/esbuild tools/vegetation/lod.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile="$file" --log-level=warning
node "$file"
