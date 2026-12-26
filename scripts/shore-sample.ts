// Sample both directions from game terrain, then check every through-service grid.
import assert from 'node:assert/strict';
import { hamaderaFrame, fieldAnchor } from '../src/world/field/placement';
import { PerspectiveCamera, Scene } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import {readFileSync, writeFileSync} from 'node:fs';
import {RIVER_WATER} from '../src/world/river';
import { getTerrain } from '../src/world/terrain';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
const chrome = { innerWidth: 1080, innerHeight: 850, devicePixelRatio: 1 };
Object.assign(globalThis, { window: chrome, location: { search: process.env.SCENERY_QUERY ?? '?pilot=tadaoka' },
  // Three's ImageLoader requires an image target even without an active WebGL context.
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

async function run(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene(), events = new EventBus();
  const ctx = { route, track, scene, events, camera: new PerspectiveCamera(), rng: createRng(), light: { night: 0, tunnel: 0 } } as GameContext;

  await loadOsmFor(route);
  const marker=route.coastalLandmarks!.find(o=>o.label==='石津川橋梁')!;
  const sign=(marker.reversed??route.id.endsWith('-up'))?-1:1;
  const frame=fieldAnchor(route); if(frame)hamaderaFrame.set(route,frame);
  const T=getTerrain(ctx), base=track.at(marker.s,2,0), t=track.trackAt(marker.s);
  const banks:number[][][]=[];
  for(const side of [-1,1]){
    let row=[];
    for(let x=side<0?-66:-52;x<=56;x+=2) {
      // At the western bend the bank turns across the profile axis.
      // Scan perpendicular to the channel there to avoid a 20 m jump.
      if(side<0 && x===-16) {
        for(let y=-59;y<=-35;y+=2){
          let a=-22,b=-10;
          const wet=(v:number)=>T.riverDepth(marker.s+y*sign,2+sign*v)>-RIVER_WATER;
          assert(wet(a)&&!wet(b));
          for(let k=0;k<14;k++){const m=(a+b)*.5;if(wet(m))a=m;else b=m;}
          row.push([+((a+b)/2).toFixed(3),y]);
        }
        continue;
      }
      const lat=2+sign*x,s=(u:number)=>marker.s+sign*side*u;
      const depth=(u:number)=>T.riverDepth(s(u),lat);
      let u=97;
      while(u> -22&&depth(u)<-RIVER_WATER)u--;
      assert(u>-22 && u<96 && depth(u-5)>4.5,JSON.stringify({u,x,side}));
      let h=u+1;
      for(let i=0;i<12;i++){const m=(u+h)/2;if(depth(m)< -RIVER_WATER)h=m;else u=m;}
      const q=s(u),p=track.at(q,lat,0),dx=sign*(p.x-base.x),dz=sign*(p.z-base.z);
      assert(Math.abs(dx*t.rx+dz*t.rz-x)<.02 && Math.abs(T.dryY(q)-base.y+9)<.01);
      row.push([x,+(dx*t.rz-dz*t.rx).toFixed(3)]);
    }
    banks.push(row);
  }
  releaseOsmData();
  return banks;
}
// Average the two source grids only where their waterlines agree to < 1 m.
// The bend uses cross-sections on the second axis as well.
const a=await run('shiokaze'), b=await run('shiokaze-up');
const section=a.map((bank,j)=>bank.map(([x,y],k)=>{
  const u=b[j][k][1];
  const l=b[j][k][0];
  assert(Math.abs(x-l)<1);
  assert(Math.abs(y-u)<1);
  return [+((x+l)/2).toFixed(3),+((y+u)/2).toFixed(3)];
}));
if(process.argv.includes('--write'))writeFileSync('tools/hamadera/shore.json',JSON.stringify(section)+'\n');
else {
  assert.deepEqual(section,JSON.parse(readFileSync('tools/hamadera/shore.json','utf8')));
  for (const [id,route] of Object.entries(ROUTES)) {
    if(!route.coastalLandmarks?.some(m=>m.label==='石津川橋梁'))continue;
    const rows=id==='shiokaze'?a:id==='shiokaze-up'?b:await run(id);
    let delta=0;
    rows.forEach((row,j)=>row.forEach(([x,y],k)=>{delta=Math.max(delta,Math.hypot(x-section[j][k][0],y-section[j][k][1]));}));
    console.log(id,'metres',delta);
    assert(delta<.55);
  }
}
