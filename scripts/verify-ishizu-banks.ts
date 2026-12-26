import { ishizuEntrance } from '../src/world/field/ishizu-entrances';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { checkClearance } from '../src/debug/clearance';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { GeoBatch } from '../src/world/batch';
import { ishizuBanks } from '../src/world/field/ishizu-banks';

let cases=0;
for(const src of Object.values(ROUTES)){
  const mark=src.coastalLandmarks?.find(st=>st.label==='石津川橋梁');
  if(!mark)continue;
  const route={...src,coastalLandmarks:[mark]};
  const dir=(mark.reversed??route.id.endsWith('-up'))?-1:1;
  const center=(route.tracks[0]+route.tracks[1])/2;
  const track=buildTrack(route);
  await loadOsmFor(route);
  for(const lite of [false,true]){
    const ctx={route,track,scene:new Scene(),events:new EventBus(),
      renderer:{shadowMap:{enabled:!lite}}} as unknown as GameContext;
    const batch=new GeoBatch();
    const segments=ishizuBanks(ctx,batch,mark.s,dir,center,lite);
    const g=batch.geometry('coastal')!;
    g.computeBoundingBox();
    const box=g.boundingBox!;
    assert.equal(segments,lite?58:118);
    assert(box.min.y < -4.39 && box.max.y <= .121);
    buildCoastalLandmarks(ctx);
    const r=await checkClearance(ctx);
    console.log(src.id,center,lite,segments,box.min.y,box.max.y,r.tris,r.points,r.hits.length);
    assert.equal(r.tris,(lite?125:229)*12+segments*(lite?12:16));
    assert.deepEqual(r.hits,[]);
    cases++;
  }
  releaseOsmData();
}
assert.equal(cases,24);

for(const high of [true,false])for(const east of [true,false]){
  const totals=[];
  for(const lite of [false,true]){
    let parts=0;
    ishizuEntrance((x,y,z,w,h,d)=>{
      assert(w>0&&h>0&&d>0);
      assert(x-w/2>=-19.601 && x+w/2<=-6.899);
      assert(y-h/2>=-.001 && y+h/2<=(high?8:4.7));
      assert(Math.abs(z)+d/2<=13.301);
      parts++;
    },high,east,lite);
    totals.push(parts);
  }
  assert(totals[1]<=totals[0]);
  console.log({high,east,totals});
}
