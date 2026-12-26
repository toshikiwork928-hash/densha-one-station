import { checkClearance } from '../src/debug/clearance';
import { observeReservedRoad, onPavement, releaseRoadVerge } from '../src/world/road-verge';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { buildTown } from '../src/world/town-jp';
import { hamaderaFrame, fieldAnchor } from '../src/world/field/placement';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createEnvironment } from '../src/env/environment';
import { buildCatenary } from '../src/world/catenary';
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
  await loadOsmFor(route); const frame=fieldAnchor(route); if(frame)hamaderaFrame.set(route,frame);
  await loadEntries(ctx,low);
  buildCatenary(ctx);
  buildStations(ctx);
  scene.updateMatrixWorld(true);
  const entries=scene.children.filter(m=>m.name.startsWith('FieldEntry_'));
  assert.equal(entries.length,2);
  const data=entries.map(root=>{
    const inv=root.matrixWorld.clone().invert();
    const lower=new THREE.Box3(), whole=new THREE.Box3();
    // Test the whole upper perimeter, with the island, grasses and
    // signs taken from the generated GLB. Asphalt meets the lane on purpose.
    const raised=new THREE.Box3();
    const court=scene.getObjectByName(root.name.replace('FieldEntry_','StationCourt_'));
    assert(court);
    court.traverse(m=>{
      if (!(m instanceof THREE.Mesh))return;
      const mat=inv.clone().multiply(m.matrixWorld);
      const pos=m.geometry.attributes.position,v=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(mat);
        if(v.y>.14)raised.expandByPoint(v);
      }
    });
    root.traverse(m=>{
      if (!(m instanceof THREE.Mesh))return;
      const mat=inv.clone().multiply(m.matrixWorld);
      const pos=m.geometry.attributes.position,v=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(mat);
        if(v.y<3)lower.expandByPoint(v);
        whole.expandByPoint(v);
      }
    });
    assert(!lower.isEmpty() && !whole.isEmpty());
    return {name:root.name,inv,lower,whole,raised,fixture:Infinity,join:Infinity,rows:0,body:Infinity,roof:Infinity,old:Infinity,point:[] as number[]};
  });
  const detach=observeReservedRoad(ctx,(path,width)=>{
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],steps=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.18));
      for(const o of data) {
        const first=new THREE.Vector3(a.x,a.y??0,a.z).applyMatrix4(o.inv);
        const end=new THREE.Vector3(b.x,b.y??0,b.z).applyMatrix4(o.inv);
        if(Math.min(first.x,end.x)>150||Math.max(first.x,end.x)<-150||Math.min(first.z,end.z)>150||Math.max(first.z,end.z)<-150)continue;
        for(let j=0;j<=steps;j++){
          const x=first.x+(end.x-first.x)*j/steps,z=first.z+(end.z-first.z)*j/steps,h=first.y+(end.y-first.y)*j/steps;
          if(h< -1||h>7.8)continue;
          const rect=(front:number,back:number,z0:number,z1:number)=>Math.hypot(Math.max(0,front-x,x-back),Math.max(0,z0-z,z-z1))-width/2;
          const gap=(b:THREE.Box3)=>rect(b.min.x,b.max.x,b.min.z,b.max.z);
          const d=gap(o.lower),roof=gap(o.whole);
          if(d<o.body)o.point=[x,z,h,width];
          o.body=Math.min(o.body,d);
          o.roof=Math.min(o.roof,roof);
          o.old=Math.min(o.old,rect(-.3,10.3,-13.3,13.3));
          if(!o.raised.isEmpty())o.fixture=Math.min(o.fixture,gap(o.raised));
          const approach=o.name.endsWith('SuwaEast')
            ? rect(-41.5,-17.7,-9.53,-7.47) : rect(-17.8,-.4,-28,28);
          o.join=Math.min(o.join,approach);
          o.rows++;
        }
      }
    }
  });
  buildCoastalLandmarks(ctx);buildStationLandmarks(ctx);buildTown(ctx);
  detach();
  for(const {name,body,roof,fixture,join,rows} of data){
    console.log(id,name,{body,roof,fixture,join,rows});
    assert(rows && roof>.1 && fixture>.1);
    assert(join<=0);
  }
  // Inspect actual static triangles, including overhangs below head height,
  // in addition to the road-reservation checks. The road edge and the apron
  // meet below the test box. Instanced objects are checked separately.
  scene.updateMatrixWorld(true);
  for(const {name,inv} of data){
    if(!name.endsWith('SuwaEast'))continue;
    const walk=new THREE.Box3(new THREE.Vector3(-41.5,.145,-9.71),new THREE.Vector3(-17.8,2.6,-7.29));
    const tri=new THREE.Triangle();
    let hits=0, tested=0;
    scene.traverse(m=>{
      if(!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh || m instanceof THREE.BatchedMesh)return;
      const mat=inv.clone().multiply(m.matrixWorld);
      const g=m.geometry as THREE.BufferGeometry;
      if(!g.boundingBox)g.computeBoundingBox();
      if(!g.boundingBox || !walk.intersectsBox(g.boundingBox.clone().applyMatrix4(mat)))return;
      const read=(v:THREE.Vector3,i:number)=>v.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(mat);
      for(let i=0;i<(g.index?.count??g.attributes.position.count);i+=3){
        read(tri.a,i);read(tri.b,i+1);read(tri.c,i+2);tested++;
        if(walk.intersectsTriangle(tri)){
          if(hits<3)console.log('crossing',m.name,tri.getMidpoint(new THREE.Vector3()).toArray());
          hits++;
        }
      }
    });
    console.log('Suwa east passage',id,{hits,tested});
    assert(hits===0&&tested>0);
  }
  const bases=scene.children.filter(o=>o.name.startsWith('FieldFenceBase_'));
  let count=0;
  for(const group of bases) {
    const mesh=group.children[0];
    assert(mesh instanceof THREE.InstancedMesh);
    count+=mesh.count;
    for(let i=0;i<mesh.count;i++){
      const pose=new THREE.Matrix4();
      mesh.getMatrixAt(i,pose);
      for(let j=-3;j<=3;j+=.25){
        const p=new THREE.Vector3(j,0,0).applyMatrix4(pose);
        assert(!onPavement(ctx,p,.49),'fence over road '+id);
      }
    }
  }
  console.log(id,'fitted verge panels',count);
  assert(count>0);
  for(const filter of [/FieldEntry_/,/StationCourt_/,/FieldFenceBase_/]){
    const result=await checkClearance(ctx,{filter});
    console.log(id,filter,result.tris,result.points,result.hits.length);
    assert(result.tris>0);
    assert.deepEqual(result.hits,[]);
  }
  releaseRoadVerge(ctx);releaseOsmData();
}
for(const id of process.argv.length>2?process.argv.slice(2):['shiokaze','shiokaze-up'])await probe(id,false);
