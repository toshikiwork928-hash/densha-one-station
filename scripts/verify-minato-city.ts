import {loadNorth,finishNorth} from '../src/world/north/field';
import {minatoFrame} from '../src/world/field/minato-spans';
import {fieldAnchor,hamaderaFrame} from '../src/world/field/placement';
import {buildCoastalLandmarks} from '../src/world/coastal-landmarks';
import {buildStationLandmarks} from '../src/world/station-landmark';
import {buildTown} from '../src/world/town-jp';
import {loadOsmFor,releaseOsmData} from '../src/world/osm-town';
import {getTerrain} from '../src/world/terrain';
import {observeReservedRoad,releaseRoadVerge} from '../src/world/road-verge';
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

  await loadOsmFor(route);
  const field=fieldAnchor(route);if(field)hamaderaFrame.set(route,field);
  const f=minatoFrame(route)!,T=getTerrain(ctx);
  await Promise.all([loadNorth(ctx,low),loadEntries(ctx,low)]);
  type Segment={a:{x:number;z:number;y?:number};b:Segment['a'];w:number};
  const roads:Segment[]=[];
  const detach=observeReservedRoad(ctx,(path,w)=>{
    for(let i=1;i<path.length;i++)roads.push({a:path[i-1],b:path[i],w});
  });
  buildStructures(ctx);buildStations(ctx);
  buildCoastalLandmarks(ctx);buildStationLandmarks(ctx);
  buildTown(ctx);finishNorth(ctx);scene.updateMatrixWorld(true);
  detach();
  const classes:Record<string,number>={},samples=[0,0,0,0],intervals=Array(14).fill(0);
  const south=Array.from({length:2741},(_,i)=>track.at(f.routeS(110+i*2),2,0));
  const across=[0,0,0,0,0,0,0,0,0,0];
  const positions=[];
  for(let q=7800;q<=10620;q+=2)positions.push(track.at(f.routeS(q),2,0));
  type Rect={p:THREE.Vector3;u:THREE.Vector3;v:THREE.Vector3;x:number;z:number;q:number;name:string};
  const lots:Rect[]=[];
  let overlap=0,gap=0,street=0;
  const radius=(b:Rect,n:THREE.Vector3)=>Math.abs(n.dot(b.u))*b.x+Math.abs(n.dot(b.v))*b.z;
  scene.traverse(o=>{
    if(!(o instanceof THREE.InstancedMesh)||!o.userData.minatoLot||!o.name.startsWith('North_Shell_'))return;
    const name=o.name.slice('North_Shell_'.length);
    classes[name]=(classes[name]??0)+o.count;
    if(name==='Paving')return;
    o.geometry.computeBoundingBox();
    const bb=o.geometry.boundingBox!,size=bb.getSize(new THREE.Vector3());
    for(let i=0;i<o.count;i++){
      const m=new THREE.Matrix4();o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
      const p=bb.getCenter(new THREE.Vector3()).applyMatrix4(m);
      let best=Infinity,q=0,lat=0;
      for(const [j,a] of positions.entries()){
        const d=(p.x-a.x)**2+(p.z-a.z)**2;
        if(d<best){
          best=d;q=7800+j*2;
          const t=track.trackAt(f.routeS(q));lat=(p.x-a.x)*t.rx+(p.z-a.z)*t.rz;
        }
      }
      const isSouth=best>500*500;
      if(isSouth)for(const [j,a] of south.entries()){
        const d=(p.x-a.x)**2+(p.z-a.z)**2;
        if(d<best){
          best=d;q=110+j*2;
          const t=track.trackAt(f.routeS(q));lat=(p.x-a.x)*t.rx+(p.z-a.z)*t.rz;
        }
      }
      const y=new THREE.Vector3().setFromMatrixPosition(m).y;
      gap=Math.max(gap,Math.abs(y-T.terrainY(f.routeS(q),2+lat)));
      if(isSouth){
        assert(q>=110 && q<5582);
        const k=[1010,2010,3210,4910,5582].findIndex(end=>q<end);
        across[2*k+(lat*f.dir<0?0:1)]++;
      }else{
      assert(q>=7808&&q<=10602);
      samples[(q<9310?0:2)+(lat*f.dir<0?0:1)]++;
      intervals[Math.floor((q-7800)/200)]++;
      }
      const u=new THREE.Vector3().setFromMatrixColumn(m,0),v=new THREE.Vector3().setFromMatrixColumn(m,2);
      const x=size.x*u.length()/2,z=size.z*v.length()/2;
      const lot={p,u:u.normalize(),v:v.normalize(),x,z,q,name};
      for(const a of lots){
        const d=a.p.clone().sub(p);
        if([a.u,a.v,u,v].every(n=>Math.abs(d.dot(n))+.002<radius(a,n)+radius(lot,n))){
          if(++overlap<4)console.log('conflict',a.q,a.name,q,name);
        }
      }
      // The reserved path includes curbs. Check the full projected
      // footprint, then reject vertically separated levels.
      const r=Math.hypot(x,z);
      for(const {a,b,w} of roads){
        if(p.x<Math.min(a.x,b.x)-w-r||p.x>Math.max(a.x,b.x)+w+r||
           p.z<Math.min(a.z,b.z)-w-r||p.z>Math.max(a.z,b.z)+w+r)continue;
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
        if(len<.001)continue;
        const t=new THREE.Vector3(dx/len,0,dz/len),n=new THREE.Vector3(-t.z,0,t.x);
        const delta=new THREE.Vector3(p.x-a.x-dx/2,0,p.z-a.z-dz/2);
        if([u,v,t,n].some(axis=>Math.abs(delta.dot(axis))+.002>=radius(lot,axis)+
              .5*(len*Math.abs(t.dot(axis))+w*Math.abs(n.dot(axis)))))continue;
        const level=THREE.MathUtils.lerp(a.y??0,b.y??0,THREE.MathUtils.clamp(.5+delta.dot(t)/len,0,1));
        if(level<y-.15||level>2*p.y-y)continue;
        if(++street<8)console.log('road',name,q,lat,w,level,y);
      }
      lots.push(lot);
    }
  });
  const hits=await checkClearance(ctx,{filter:/North_/});
  console.log(JSON.stringify({id,low,samples,across,intervals,classes,overlap,gap,street,triangles:hits.tris,hits:hits.hits.length}));
  assert(across.every(n=>n>0));
  assert(hits.tris>0 && samples.every(n=>n>0) && classes.Paving>0);
  assert.equal(hits.hits.length,0);
  assert.equal(overlap,0);
  assert.equal(street,0);
  assert(gap<.09 && intervals.every(n=>n>0));
  releaseOsmData();releaseRoadVerge(ctx);
}
const ids=process.argv.slice(2);
for(const id of ids.length?ids:['shiokaze','shiokaze-up'])for(const low of [true,false])await probe(id,low);
