import { checkClearance } from '../src/debug/clearance';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createEnvironment } from '../src/env/environment';
import { buildStructures } from '../src/world/structures';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

import { readFileSync } from 'node:fs';
import { loadEntries } from '../src/world/field/station-entries';
import { buildStations } from '../src/world/stations';

// Use the distributed meshes and real loader. Node has no image decoder;
// decoded textures, shader output and visibility are checked in the game.
const request=globalThis.fetch;
Object.assign(globalThis,{ self:globalThis, createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop())) });

async function probe(id:string,low:boolean) {
  const route=structuredClone(ROUTES[id]),track=buildTrack(route),scene=new THREE.Scene();
  const ctx={route,track,scene,events:new EventBus(),camera:new THREE.PerspectiveCamera(),rng:createRng(),
    env:createEnvironment(scene),renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},
    state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as GameContext;
  await loadEntries(ctx,low);
  buildStructures(ctx);
  buildStations(ctx);
  scene.updateMatrixWorld(true);
  for (const part of ['RailEdge','RailRoof','RailWall']){
    const objects=scene.children.filter(m=>m.name==='RailKit_'+part);
    assert(objects.length>0);
    for(const root of objects){
      assert(root.getObjectByName('Shell_'+part));
      assert.equal(!!root.getObjectByName('Detail_'+part),!low);
    }
    const r=await checkClearance(ctx,{filter:new RegExp('RailKit_'+part)});
    console.log(id,low?'lite':'full',part,objects.length,r.tris,r.points,r.hits.length);
    assert(r.tris>0);
    if(r.hits.length)console.log(r.hits.slice(0,2));
    assert.equal(r.hits.length,0);
  }
}
for(const id of ['shiokaze','shiokaze-up'])for(const low of [true,false])await probe(id,low);
