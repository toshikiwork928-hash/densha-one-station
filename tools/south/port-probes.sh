#!/bin/bash
# Export the local coordinates of the road probes under each passenger gallery.
set -eu
name=$(mktemp scripts/south-pier-XXXXXX.ts)
trap 'unlink "$name"' EXIT
sed -e '/const clearance = new RoadClearance()/a\  const gallery:any[]=[]; const auditPier=(p:any)=>{for(const {inv,w} of gallery){const v=new Vector3(p.x,p.y,p.z).applyMatrix4(inv);if(Math.abs(v.z)<1.5 && Math.abs(v.x)<w/2+1) console.log("gallery",w,v.x,v.z)}};' \
-e '/const \[key, part, matrix, color, , tag\] = args;/a\    if(color===0xa9aba4 && this.parent)gallery.push({inv:this.parent.clone().invert(),w:Math.round(matrix.elements[0]-.5)});' \
-e '/const b = clearance.find({ ...p, y });/i\      auditPier(p);' scripts/verify-road-scene.ts > "$name"
bundle="node_modules/.cache/$(basename "$name" .ts).mjs"
node_modules/.bin/esbuild "$name" --bundle --platform=node --format=esm --external:three --outfile="$bundle" --log-level=warning --loader:.css=empty
node "$bundle" misaki-wakayamako misaki-wakayamako-up
