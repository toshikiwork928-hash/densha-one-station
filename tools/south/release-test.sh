#!/bin/bash
set -eu
node_modules/.bin/esbuild tools/south/release-scope.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/release-scope.mjs --log-level=warning
node node_modules/.cache/release-scope.mjs
