#!/bin/bash
# Run from repository root. The node checker supplies canvas but no DOM image loader.
set -eu
name=$(mktemp scripts/south-check-XXXXXX.ts)
trap 'unlink "$name"' EXIT
sed '/(globalThis as any).document =/a THREE.TextureLoader.prototype.load = () => new THREE.Texture();' scripts/check-clearance.ts > "$name"
node_modules/.bin/esbuild "$name" --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/south-check.mjs --log-level=warning --loader:.css=empty
for route in "$@";do
 node node_modules/.cache/south-check.mjs --route="$route" --service=local --all || echo "Check $route clearance"
 npm run verify:road-scene -- --strict "$route" || echo "Check $route roads"
done
