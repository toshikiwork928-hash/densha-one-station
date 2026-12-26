#!/bin/bash
set -eu
mkdir -p "$1"
for step in verify:critical verify:stages verify:real-diagram verify:scenery verify:crossing-approach verify:road-collision build; do
 echo "$step"
 npm run "$step" >"$1/$step" 2>&1
done
npm run verify:road-scene -- --strict sakuragaoka >"$1/roads" 2>&1
echo PASS
