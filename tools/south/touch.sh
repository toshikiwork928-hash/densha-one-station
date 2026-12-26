#!/bin/bash
# Keep the repository's touch operations and selectors. Use system Chromium
# in the CPU-only Linux environment and allow more time for cold startup.
set -eu
name=$(mktemp scripts/south-touch-XXXXXX.cjs)
trap 'unlink "$name"' EXIT
sed -e "s|pk = optional('@sparticuz/chromium'),|pk = {executablePath:()=>'/usr/bin/chromium',args:['--no-sandbox']},|" -e 's/130000/540000/' scripts/qa-touch.cjs >"$name"
# Local airport course is selected under the shared Namba direction.
sed -i "s@await p.locator('\[data-dir\].on').getAttribute('data-dir')@await p.locator(id==='airport' ? '[data-local].on' : '[data-dir].on').getAttribute(id==='airport'?'data-local':'data-dir')@" "$name"
# Simulate an unavailable CDN without fetching outside code or assets.
# Keep the actual game fallback, browser errors and assertions intact.
if [ "${QA_OFFLINE:-}" = 1 ]; then
  sed -i '/^    if (cache)$/i\    await p.route("https://**/*", r=>r.fulfill({status:204,headers:{"access-control-allow-origin":"*"}}));' "$name"
fi
QA_URL="http://localhost:$1/" QA_OUT="$2" QA_ROUTES="$3" QA_SERVICE=local QA_POINTS='[]' QA_VIEWS=320x568,393x852 node "$name"
