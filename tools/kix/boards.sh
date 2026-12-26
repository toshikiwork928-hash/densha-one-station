set -eu
node_modules/.bin/esbuild scripts/verify-nameboards.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/boards.mjs --log-level=warning
node node_modules/.cache/boards.mjs "$@"
