import { buildElevatedConcourse } from '../src/world/coastal-stations';
import { islandOffset } from '../src/route/service';
import { checkClearance } from '../src/debug/clearance';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

import { readFileSync } from 'node:fs';
import { loadEntries } from '../src/world/field/station-entries';

// Use the distributed meshes and real loader. Node has no image decoder;
// decoded textures, shader output and visibility are checked in the game.
const request=globalThis.fetch;
Object.assign(globalThis,{ self:globalThis, createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop())) });

let cases=0;
for(const route of Object.values(ROUTES)){
  const sta=route.stations.find(t=>t.name==='湊');
  if(!sta)continue;
  const s=(sta.platform.from+sta.platform.to)/2;
  const dir=route.stations[route.stations.indexOf(sta)-1].name==='石津川'?1:-1;
  const deck=route.structures!.find(k=>k.kind==='viaduct' && k.from<s && s<k.to)!;
  for(const lite of [false,true]){
    const ctx={route,track:buildTrack(route),scene:new THREE.Scene(),events:new EventBus(),
      light:{night:0,tunnel:0},renderer:{shadowMap:{enabled:!lite},capabilities:{getMaxAnisotropy:()=>1}}} as unknown as GameContext;
    await loadEntries(ctx,lite);
    buildElevatedConcourse(ctx,sta,[2],-sta.island!.spread);
    ctx.scene.updateMatrixWorld(true);
    const hall=ctx.scene.getObjectByName('Minato_2021')!;
    assert(hall && hall.getObjectByName('Shell_Minato'));
    assert.equal(!!hall.getObjectByName('Detail_Minato'),!lite);
    const inverse=hall.matrixWorld.clone().invert();
    const panels:THREE.Vector3[]=[];
    ctx.scene.traverse(o=>{
      if(o instanceof THREE.Mesh && o.geometry.type==='PlaneGeometry'){
        panels.push(o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse));
      }
    });
    assert.equal(panels.length,2);
    const gate=hall.localToWorld(new THREE.Vector3(0,0,-7.4));
    const at=ctx.track.at(s+7.4*dir,2,0);
    assert(Math.hypot(gate.x-at.x,gate.z-at.z)<.01);
    const clear=at.y-gate.y-6-2.1; // underside of transverse beam
    assert(clear>.8);
    // Check the actual station-relative support pitch on each through route.
    let separation=Infinity;
    for(let q=deck.from+12;q<deck.to-4;q+=20){
      if(route.reserved?.some(z=>z.noPiers&&q>z.from&&q<z.to))continue;
      separation=Math.min(separation,Math.abs(q-s-7.4*dir)-3.72-.5);
    }
    assert(separation>1);
    for(const p of panels){
      assert(Math.abs(Math.abs(p.x)-8.77)<.001&&Math.abs(p.y-4.19)<.001&&Math.abs(p.z+7.4)<.001);
    }
    const r=await checkClearance(ctx);
    assert(r.tris>900);
    assert.deepEqual(r.hits,[]);
    // Check that track intrusions are actually detected.
    const obstruction=new THREE.Mesh(new THREE.BoxGeometry(1,2,1));
    obstruction.position.copy(ctx.track.at(s,islandOffset(route,0,s),2.5));
    ctx.scene.add(obstruction);
    const control=await checkClearance(ctx);
    assert(control.points>0&&control.hits.length>0);
    console.log(route.id,lite?'lite':'full',r.tris,r.hits.length,separation,clear);
    cases++;
  }
}
assert.equal(cases,24);
