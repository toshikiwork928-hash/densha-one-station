import { Scene } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { checkClearance } from '../src/debug/clearance';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { islandOffset } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { ishizugawaSteel } from '../src/world/field/ishizugawa';
let routes=0;
for(const route of Object.values(ROUTES)) {
  const names=route.stations.map(s=>s.name), a=names.indexOf('諏訪ノ森'), b=names.indexOf('石津川');
  const mark=route.coastalLandmarks?.find(o=>o.label==='石津川橋梁');
  assert.equal(!!mark,a>=0&&b>=0&&Math.abs(a-b)===1,route.id);
  if(!mark)continue;
  const dir=(mark.reversed??route.id.endsWith('-up'))?-1:1;
  assert.equal(dir,Math.sign(b-a),route.id);
  assert.equal(mark.kind,'steel-bridge');
  assert.equal(mark.length,90);
  const track=buildTrack(route),t=track.trackAt(mark.s);
  const deck=route.structures?.find(o=>o.kind==='bridge'&& o.from<=mark.s-45 && o.to>=mark.s+45);
  assert(deck);
  assert(route.structures?.some(v=>v.kind==='viaduct' && v.to===deck.from));
  assert(route.structures?.some(v=>v.kind==='viaduct' && v.from===deck.to));
  const lat=route.tracks.map(c=>c+islandOffset(route,c,mark.s)).sort((x,y)=>x-y);
  assert.equal(lat.length,2);
  assert.equal(lat[1]-lat[0],4);
  for(let u=-45;u<=45;u++){
    const p=track.trackAt(mark.s+u);
    assert(Math.abs(p.y-t.y)<.01 && Math.abs(p.phi-t.phi)<.0001);
    assert.deepEqual(route.tracks.map(c=>c+islandOffset(route,c,mark.s+u)).sort((x,y)=>x-y),lat);
  }
  console.log(route.id,mark.s,dir,t.y,lat);
  routes++;
}
assert.equal(routes,12);
for(const lite of [false,true]){
  let n=0,min=Infinity;
  ishizugawaSteel((a,z,w,d)=>{
    n++;
    assert(Math.min(a[0],z[0])>=-45&&Math.max(a[0],z[0])<=45);
    if(Math.max(a[2],z[2])>2)assert(Math.max(a[1],z[1])<-6);
    const left=Math.min(a[1],z[1])-w/2,right=Math.max(a[1],z[1])+w/2;
    for(const rail of [-2,2])min=Math.min(min,Math.max(left-rail,rail-right));
    assert(min>=1.9);
    assert(w>0&&d>0);
  },lite);
  console.log({lite,n,min});
}

async function verifySteelMeshes() {
  let checked=0;
  for(const src of Object.values(ROUTES)){
    const mark=src.coastalLandmarks?.find(st=>st.label==='石津川橋梁');
    if(!mark) continue;
    // Keep actual track, platform and loop data. Isolate only the steelwork
    // for the built-in triangle sampler, including the post-batch transforms.
    for(const shadows of [true,false]){
      const route={...src,coastalLandmarks:[mark]};
      const scene=new Scene();
      const ctx={route,track:buildTrack(route),scene,events:new EventBus(),
        renderer:{shadowMap:{enabled:shadows}}} as unknown as GameContext;
      buildCoastalLandmarks(ctx);
      const r=await checkClearance(ctx);
      assert.equal(r.tris,(shadows?229:125)*12);
      assert(r.points>1000);
      assert.deepEqual(r.hits,[],src.id);
      console.log(src.id,shadows?'full':'lite',r.tris,r.points,r.hits.length);
      checked++;
    }
  }
  assert.equal(checked,24);
}
await verifySteelMeshes();
