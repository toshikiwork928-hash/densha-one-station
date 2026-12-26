#!/bin/bash
set -eu
file=node_modules/.cache/verify-forest.mjs
node_modules/.bin/esbuild tools/vegetation/audit.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile="$file" --log-level=warning
node --expose-gc "$file" "$@"
