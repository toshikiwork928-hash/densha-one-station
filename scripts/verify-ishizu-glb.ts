import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {EventBus} from '../src/core/events';
import type {GameContext} from '../src/core/context';
import {ROUTES} from '../src/route';
import {islandOffset} from '../src/route/service';
import {buildTrack} from '../src/route/track';
import {loadIshizuBridge} from '../src/world/field/ishizugawa';
import {buildCoastalLandmarks} from '../src/world/coastal-landmarks';
import {coastalDeckBounds} from '../src/world/structures';
import {buildCatenary,catenaryPoles} from '../src/world/catenary';
import {checkClearance} from '../src/debug/clearance';

const request=globalThis.fetch;
Object.assign(globalThis,{self:globalThis,createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop()))});
let n=0;
for(const src of Object.values(ROUTES)){
  const st=src.coastalLandmarks?.find(l=>l.label==='石津川橋梁');
  if(!st)continue;
  const route={...src,coastalLandmarks:[st]},track=buildTrack(route);
  const ctx={route,track,scene:new THREE.Scene(),events:new EventBus(),
    renderer:{capabilities:{getMaxAnisotropy:()=>1},shadowMap:{enabled:true}}} as unknown as GameContext;
  const dir=(st.reversed??src.id.endsWith('-up'))?-1:1;
  const centre=route.tracks.reduce((a,l)=>a+l+islandOffset(route,l,st.s),0)/2;
  const bounds=coastalDeckBounds(ctx);
  buildCatenary(ctx);
  const poles=catenaryPoles(ctx.scene).filter(p=>Math.abs(p.s-st.s)<46);
  for(const low of [true,false]){
    ctx.scene=new THREE.Scene();
    await loadIshizuBridge(ctx,low);
    const root=ctx.scene.getObjectByName('Ishizugawa_2021');
    assert(root);
    assert.equal(!!root.getObjectByName('Detail_Truss'),!low);
    buildCoastalLandmarks(ctx);
    const r=await checkClearance(ctx);
    assert.deepEqual(r.hits,[],src.id);
    let tris=0;
    const steel=root.getObjectByName('Shell_Girders') as THREE.Mesh;
    const girder=new THREE.Box3().setFromBufferAttribute(steel.geometry.attributes.position as THREE.BufferAttribute);
    assert(Math.abs(girder.min.y-.02)<.001);
    let outer=-Infinity,nearest=Infinity;
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      tris+=o.geometry.index.count/3;
      if(o.name.endsWith('_Girders'))return;
      const q=o.geometry.attributes.position;
      for(let i=0;i<q.count;i++)outer=Math.max(outer,q.getX(i));
    });
    assert.equal(tris,r.tris,'duplicated fallback');
    for(let k=-45;k<=45;k++){
      const s=st.s+k*dir;
      const deck=bounds(s).map(l=>(l-centre)*dir).sort((a,b)=>a-b);
      assert(outer<deck[0]&&deck[0]+.25<girder.min.x&&deck[1]-.25>girder.max.x,src.id+' '+deck);
      const p=new THREE.Vector3(0,0,-k).applyMatrix4(root.matrixWorld);
      assert(p.distanceTo(track.at(s,centre,0))<.01);
    }
    for(const p of poles){
      const x=(p.lat-centre)*dir;
      nearest=Math.min(nearest,Math.abs(x)-girder.max.x,x-outer);
    }
    console.log(src.id,low?'lite':'full',r.tris,r.hits.length,poles.length,nearest,outer);
    assert(nearest>.31); // 620 mm bridge base plate in catenary.ts
    n++;
  }
}
assert.equal(n,24);
