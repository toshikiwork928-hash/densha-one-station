#!/bin/bash
# After play.cjs, views.cjs and regression.sh. ROOT contains old, final,
# hamadera and release subdirectories. Store the comparable records only.
set -eu
out=docs/sakura
python tools/sakura/verify.py "$1" >"$out/verification.txt"
python tools/sakura/boards.py "$1" >"$out/render.txt"
for d in old final;do
 for q in mid low;do
  for suffix in '' -play -fixed;do
   gzip -nc "$1/$d/$q$suffix.json" >"$out/$d-$q$suffix.json.gz"
  done
 done
done
for f in "$1"/release/* "$1"/baseRoad "$1"/bake;do
 echo "## $(basename "$f")";cat "$f"
done | gzip -n >"$out/regression.log.gz"
cp "$1"/final/*load.json "$out"
cp "$1"/hamadera/views.jsonl "$out/hamadera.jsonl"
sha256sum src/world/field/sakura*.glb.gz tools/sakura/sakura.blend >"$out/models.sha256"
