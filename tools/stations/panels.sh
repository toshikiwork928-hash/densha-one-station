#!/usr/bin/env bash
# Assemble recorded game frames, keeping the viewport, camera and HUD intact.
# Run after report.py. Input is the evidence directory in the skill.
set -eu
src=${1:?Provide a directory of paired captures}
out=${2:?Provide an output directory for WebP panels}
mkdir -p "$out"
out=$(cd "$out" && pwd)
cd "$src"
station_panel() {
  local name="$1" tile="$2" size="$3"
  shift 3
  magick montage "$@" -background '#233340' -tile "${tile}x" -geometry "${size}+2+2" \
    -quality 86 -strip "$out/$name.webp"
}
station_comparison() {
  local name="$1" base="$2" test="$3" key
  shift 3
  local pairs=()
  for key in "$@"; do pairs+=("$base/$key.webp" "$test/$key.webp"); done
  station_panel "$name" 2 640x380 "${pairs[@]}"
}
station_panel pilot 2 700x416 after-final/{s-roof,s-gates,t-west,t-east}.webp
station_comparison shichido-entrance before-final after-final s-west s-gates s-mezz
station_comparison shichido-platform before-final after-final s-roof s-platform s-stair
station_comparison takojizo-west before-final after-final t-west t-front t-lobby
station_comparison takojizo-east before-final after-final t-east t-ramp t-platform
station_comparison location before-final after-final s-over t-over t-west-side
station_comparison canopy after-final field-low h-approach t-approach s-approach
station_comparison lighting field-low field-night s-gates s-platform t-front t-lobby t-ramp
station_panel select 2 690x406 menu/pc-{down,up}/{s,t}-menu.jpg
for dir in up down; do
  frames=()
  for view in s-approach s-open t-approach t-open; do
    frames+=("baseline-menu/pc-$dir/$view.jpg" "menu/pc-$dir/$view.jpg")
  done
  station_panel "drive-$dir" 2 660x388 "${frames[@]}"
done
station_panel departures 2 640x376 menu/pc-{down,up}/{s,t}-{outside,departure}.jpg
station_panel mobile 4 '348x735>' menu/{phone,small}-{down,up}/s-open.jpg menu/{phone,small}-{down,up}/t-open.jpg
station_panel lite 2 600x357 menu/lite-{down,up}/{s,t}-outside.jpg
station_panel rain 2 585x270 menu/wide-{down,up}/{s,t}-{approach,outside}.jpg
# Working iterations are optional. Keep the older frames before overwriting
# an experimental build, matching the same station, camera and weather.
if [[ -e review/t-front.webp && -e review/t-lobby.webp && -e after/t-platform.webp ]]; then
  station_panel revisions 2 640x380 review/t-front.webp after-final/t-front.webp \
    review/t-lobby.webp after-final/t-lobby.webp after/t-platform.webp after-final/t-platform.webp
fi
