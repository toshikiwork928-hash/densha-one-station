import assert from 'node:assert/strict';
import data from '../src/data/osm/namba.json';
import { namba, nambaUp } from '../src/route/routes/namba';
import { nambaKishiwada, kishiwadaNamba } from '../src/route/routes/mainline-long';
import { airportInbound, airportOutbound } from '../src/route/routes/airport-inbound';
import { nambaSurfaceHighways } from '../src/world/namba-highways';
import { loadOsmFor, osmFor } from '../src/world/osm-town';
import { sectionFrame } from '../src/world/section-frame';

type Row = (number | number[])[];
const raw = data.highways as Row[];
const safe = nambaSurfaceHighways(raw);
assert.equal(safe.length, raw.length - 4);
assert.equal(raw.length, 20, 'bundled snapshot fingerprint matches current source');
const cross = (rows: Row[], center: number, low: number, high: number): number[] => {
  const spans: number[] = [];
  for (const [, coords] of rows) {
    const p = coords as number[];
    for (let i=3; i<p.length; i+=3) {
      const u = (center-p[i-2])/(p[i+1]-p[i-2]);
      if (u < 0 || u >= 1 || !Number.isFinite(u)) continue;
      const s = p[i-3] + (p[i]-p[i-3])*u;
      const h = p[i-1] + (p[i+2]-p[i-1])*u;
      if (s >= low && s <= high && h > 4) spans.push(s);
    }
  }
  return spans.sort((a,b)=>a-b);
};
const two = cross(raw, 0, 2040, 2410);
assert.ok(two.some(s=>s<2130)&&two.some(s=>s>2155), 'old data contains two separate highway corridors');
const keep = cross(safe, 0, 2040, 2410);
assert.equal(keep.length,2,'retain both mapped directions of the 15号堺線 at the same crossing');
assert.ok(keep.every(s=>s>2155)&&keep[1]-keep[0]<12,'15号 is one corridor; 6号 is underground');
for(const route of [namba, nambaUp, nambaKishiwada, kishiwadaNamba, airportInbound, airportOutbound]){
  await loadOsmFor(route);
  const f=sectionFrame(namba,route)!;
  const a=f.mapS(2040), b=f.mapS(2410);
  const hits=cross(osmFor(route)?.highways??[], f.mapL(0), Math.min(a,b),Math.max(a,b));
  assert.equal(hits.length,2,route.id);
  assert.ok(hits[1]-hits[0]<13,route.id);
  console.log(route.id,'visible highway corridor:',hits.map(s=>s.toFixed(1)).join(' / '));
}
