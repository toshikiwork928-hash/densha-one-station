import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { applyService } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildStations } from '../src/world/stations';
import { buildNambaTerminal } from '../src/world/namba-terminal';
import { nambaFrame } from '../src/world/namba-frame';
import { buildWakayamashi } from '../src/world/wakayamashi';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { PLATFORM_TOP } from '../src/world/platform-level';
const sink:any=new Proxy(()=>{}, {get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):sink,set:()=>true,apply:()=>sink});
Object.assign(globalThis,{window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},
 document:{createElement:()=>({width:0,height:0,getContext:()=>sink,style:{}})},matchMedia:()=>({matches:false})});
let stations=0, floors=0, references=0, trims=0, measurements=0, maxGradeDifference=0;
const missed:string[]=[], highGrade:string[]=[];
for(const source of Object.values(ROUTES)){
 const route=structuredClone(source), service=applyService(route,'local'), track=buildTrack(route);
 const scene=new THREE.Scene(),events=new EventBus(),camera=new THREE.PerspectiveCamera();
 const ctx={route,track,scene,events,camera,service,rng:createRng(),state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as unknown as GameContext;
 await loadOsmFor(route);
 buildStations(ctx); buildWakayamashi(ctx);
 const nc=nambaFrame(ctx); if(nc)buildNambaTerminal(nc,ctx);
 scene.updateMatrixWorld(true);
 let localFloors=0,localTrims=0;
 const byStation=new Map<string,THREE.Mesh<THREE.BoxGeometry>[]>();
 scene.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  if(o.userData.platformStation && o.geometry instanceof THREE.BoxGeometry){
   const slab=o as THREE.Mesh<THREE.BoxGeometry>;
   const actual=slab.position.y+slab.geometry.parameters.height/2;
   assert(Math.abs(actual-PLATFORM_TOP)<1e-8,route.id+' '+o.userData.platformStation+' '+actual);
   const list=byStation.get(o.userData.platformStation)??[];
   list.push(slab);byStation.set(o.userData.platformStation,list);
   if(o.userData.boardingReference)references++;
   localFloors++; floors++;
  }
  if(o.name==='pilot-platform-trim'){
   const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i++)assert(p.getY(i)>PLATFORM_TOP && p.getY(i)<PLATFORM_TOP+.015);
   trims++; localTrims++;
  }
 });
 for(const st of route.stations){
  stations++;
  const name=st.name==='難波'?'なんば':st.name;
  const slabs=byStation.get(name);
  if(!slabs){ missed.push(route.id+':'+st.name);continue; }
  // Probe along the selected track platform side to catch actual track grade
  // differences between the existing level slab and route heights.
  for(let s=Math.max(st.platform.from,st.stopS-route.trainLength+3);s<=Math.min(st.stopS-2,st.platform.to);s+=5){
   const lat=(st.platform.side==='L'?-1:1)*1.8;
   const edge=track.pathAt(s,lat,0);
   const candidates=slabs.filter(f=>{const q=f.worldToLocal(edge.clone()),g=f.geometry.parameters;
     return Math.abs(q.x)<=g.width/2+.08&&Math.abs(q.z)<=g.depth/2+.08;});
   if(!candidates.length)continue;
   const d=Math.min(...candidates.map(f=>{const q=f.worldToLocal(edge.clone()), up=new THREE.Vector3(0,1,0).transformDirection(f.matrixWorld.clone().invert());
     const height=(f.geometry.parameters.height/2-q.y)/up.y;
     return Math.abs(height-PLATFORM_TOP);}));
   measurements++;maxGradeDifference=Math.max(maxGradeDifference,d);
   if(d>.10)highGrade.push(route.id+':'+st.name+':'+s.toFixed(1)+':'+d.toFixed(3));
  }
 }
 assert(localFloors>0,route.id);
 console.log(route.id,{stations:route.stations.length,floors:localFloors,trims:localTrims});
 releaseOsmData();
 scene.clear();
 if(global.gc) global.gc();
}
console.log({courses:Object.keys(ROUTES).length,stations,floors,references,trims,measurements,maxGradeDifference,misaligned:highGrade.length,examples:highGrade.slice(0,20),missed});
assert.equal(missed.length,0,'All route station platforms generated at datum');
