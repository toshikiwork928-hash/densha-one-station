import assert from 'node:assert/strict';
import { ROUTES } from '../../src/route';
import { namba } from '../../src/route/routes/namba';
import { sectionFrame } from '../../src/world/section-frame';
import { buildTrack } from '../../src/route/track';
import { runningLines } from '../../src/debug/clearance';
import { coastalDeckBounds } from '../../src/world/structures';
import { northEdge } from '../../src/world/north/corridor';
import type { GameContext } from '../../src/core/context';
import type { GeoBatch } from '../../src/world/batch';
import parts from '../../src/world/north/parts.json';

for (const [name, rows] of Object.entries(parts)) {
  for (const [x,y,z,w,h,d,r] of rows) {
    assert(w>0 && h>0 && d>0);
    if(name==='plant') {
      assert(Math.abs(x)+w/2<=1.5 && Math.abs(z)+d/2<=.925 && y>=h/2);
    } else assert(Math.abs(x)+w/2<2.7 && y-h/2-Math.abs(Math.sin(r))*w/2>-.6);
  }
}
let cases=0;
for (const route of Object.values(ROUTES)) {
  const frame=sectionFrame(namba,route);
  if(!frame)continue;
  const track=buildTrack(route), ctx={route,track} as GameContext;
  const bound=coastalDeckBounds(ctx), lines=runningLines(ctx);
  let triangles=0, min=Infinity;
  const edge=northEdge(ctx,()=>({addTris(_key:string, p:number[]) {
    triangles+=p.length/9;
    assert(p.every(Number.isFinite));
  }} as GeoBatch))!;
  for(const st of route.structures??[]) {
    if(st.kind!=='viaduct'||st.open) continue;
    for(const side of [-1,1]) {
      const test=(s:number) => {
        const bounds=bound(s), x=side<0?bounds[0]+.59:bounds[1]-.59;
        for (const line of lines) if(s>=line.from && s<=line.to)
          min=Math.min(min, Math.abs(line.lat(s)-x));
        return bounds;
      };
      edge(st.from,st.to,side,test);
    }
  }
  console.log(route.id, triangles, min);
  assert(triangles>0 && min>2);
  cases++;
}
assert.equal(cases,8);
