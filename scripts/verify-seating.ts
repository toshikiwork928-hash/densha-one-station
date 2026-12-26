import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createEnvironment } from '../src/env/environment';
import { buildCatenary } from '../src/world/catenary';
import { platformClearance } from '../src/world/platform-clearance';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

import { readFileSync } from 'node:fs';
import { loadEntries } from '../src/world/field/station-entries';
import { loadSeating, installSeating } from '../src/world/field/seating';
import { buildStations } from '../src/world/stations';
import { NAMBA_END } from '../src/route/routes/namba';
import { nambaFrame } from '../src/world/namba-frame';
import { buildNambaTerminal } from '../src/world/namba-terminal';
import { PLATFORM_TOP } from '../src/world/platform-level';

// Use the distributed meshes and real loader. Node has no image decoder;
// decoded textures, shader output and visibility are checked in the game.
const request=globalThis.fetch;
Object.assign(globalThis,{ self:globalThis, createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop())) });

type Floor=THREE.Mesh<THREE.BoxGeometry>;
async function probe(id:string,low:boolean) {
  const route=structuredClone(ROUTES[id]),track=buildTrack(route),scene=new THREE.Scene();
  const ctx={route,track,scene,events:new EventBus(),camera:new THREE.PerspectiveCamera(),rng:createRng(),
    env:createEnvironment(scene),renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},
    state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as GameContext;
  await Promise.all([loadSeating(ctx,low),loadEntries(ctx,low)]);
  buildCatenary(ctx);
  buildStations(ctx);
  const n=nambaFrame(ctx);
  if(n)buildNambaTerminal(n,ctx);
  scene.updateMatrixWorld(true);
  const before=platformClearance(ctx);
  const floors:Floor[]=[];
  scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.platformStation&&o.geometry instanceof THREE.BoxGeometry)floors.push(o as Floor)});
  const entries=scene.children.filter(m=>m.name.startsWith('FieldEntry_'));
  if(route.coastalLandmarks?.some(o=>o.label==='石津川橋梁')){
    console.log('entries',id,low?'lite':'full',entries.map(m=>m.name));
    assert.equal(entries.length,2);
    for(const key of ['Ishizu','Suwa']){
      const group=entries.find(o=>o.name.startsWith('FieldEntry_'+key));
      assert(group);
      const localFloor=floors.find(f=>f.userData.platformStation===(key==='Ishizu'?'石津川':'諏訪ノ森') &&
        Math.abs(f.parent!.worldToLocal(group.position.clone()).x)<18 &&
        Math.sign(f.parent!.worldToLocal(group.position.clone()).x)===Math.sign(f.position.x));
      assert(localFloor);
      const local=localFloor.parent!.worldToLocal(group.position.clone());
      const facing=Math.sign(local.x);
      assert(Math.abs(Math.abs(local.x)-17.2)<.0001);
      const edge=Math.abs(localFloor.position.x)+localFloor.geometry.parameters.width/2;
      assert.equal(group.children.length,low?1:2);
      let gap=Infinity, start=Infinity, end=-Infinity;
      for(const m of group.children){
        assert(m instanceof THREE.Mesh);
        const pos=m.geometry.attributes.position;
        const inv=localFloor.parent!.matrixWorld.clone().invert().multiply(m.matrixWorld);
        const v=new THREE.Vector3();
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(inv);
          // The 118 mm threshold spans the opening. Keep sign and opening aligned after Y to -Z export.
          if(m.name.startsWith('Shell_') && Math.abs(v.y-local.y-.118)<.0001){
            start=Math.min(start,v.z); end=Math.max(end,v.z);
          }
          gap=Math.min(gap,v.x*facing-edge);
          assert(v.x*facing<19.61 && Math.abs(v.z-local.z)<13.31);
          assert(v.y>=local.y-.001 && v.y<=local.y+(key==='Ishizu'?8.01:4.71));
        }
      }
      assert(end-start>4 && end-start<8);
      const sign=localFloor.parent!.children.find(o=>o instanceof THREE.Mesh &&
        o.geometry instanceof THREE.PlaneGeometry && o.geometry.parameters.width===5.48);
      assert(sign && Math.abs((start+end)/2-sign.position.z)<.001,group.name+' entrance sign');
      const court=scene.getObjectByName(group.name.replace('FieldEntry_','StationCourt_'));
      assert(court && court.children.length===(low?1:2) && court.matrixWorld.equals(group.matrixWorld));
      assert(gap>.28);
      console.log('floor gap',key,gap);
    }
  } else assert(!entries.length);
  for(const f of floors) before.obstacles(f);
  installSeating(ctx);
  scene.updateMatrixWorld(true);
  const after=platformClearance(ctx);
  const counts:Record<string,number>={};
  let total=0,details=0,roofGap=Infinity;
  scene.traverse(o=>{
    if(!(o instanceof THREE.InstancedMesh))return;
    if(o.name==='station-bench-Detail_Hardware')details+=o.count;
    if(o.name!=='station-bench-Shell_Frame')return;
    o.geometry.computeBoundingBox();
    const mat=new THREE.Matrix4();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,mat);
      const a=o.geometry.boundingBox!.clone().applyMatrix4(mat);
      assert(Math.abs(a.min.y-PLATFORM_TOP)<1e-5);
      const slab=floors.find(f=>f.parent===o.parent&&Math.abs(mat.elements[12]-f.position.x)+.25<f.geometry.parameters.width/2&&
        Math.abs(mat.elements[14]-f.position.z)+1.06<f.geometry.parameters.depth/2);
      assert(slab,id+' missing floor');
      assert(Math.abs(slab.position.y+slab.geometry.parameters.height/2-a.min.y)<1e-5);
      const x=mat.elements[12]-slab.position.x,z=mat.elements[14]-slab.position.z;
      const hits=(q:ReturnType<typeof platformClearance>)=>q.obstacles(slab).filter(b=>b.x0<x+.255&&b.x1>x-.255&&b.z0<z+1.062&&b.z1>z-1.062);
      assert.equal(hits(before).length,0,id+' station obstacle');
      assert.equal(hits(after).length,1,id+' overlapping benches or missing path obstacle');
      const name=slab.userData.platformStation;
      if(name==='なんば') {
        // The terminal roof is a separate building batch. Project the four-seat
        // envelope against each 500mm column using platform-local metres.
        const anchor=(9775+NAMBA_END+1.5)/2-mat.elements[14];
        for(const x of [-22.7,-12,0,12,24,36,48,60,70.7])for(let s=9800;s<=10020;s+=20){
          const dx=Math.max(0,Math.abs(mat.elements[12]-x)-.26-.25);
          const dz=Math.max(0,Math.abs(anchor-s)-1.07-.25);
          roofGap=Math.min(roofGap,Math.hypot(dx,dz));
        }
      }
      counts[name]=(counts[name]??0)+1;total++;
    }
  });
  assert.equal(details,low?0:total);
  console.log(id,low?'lite':'full',total,JSON.stringify(counts));
  if(id==='shiokaze') for(const k of ['石津川','浜寺公園','諏訪ノ森'])assert(counts[k],k);
  if(id==='namba')assert(counts['なんば']);
  if(counts['なんば']){console.log('terminal gap',id,roofGap);assert(roofGap>=1.65);}
  return counts;
}
for (const id of process.argv.length>2?process.argv.slice(2):Object.keys(ROUTES)) {
  const full=await probe(id,false);
  assert.deepEqual(await probe(id,true),full);
}
