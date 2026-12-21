// Trace the painted door sill through the actual train and platform matrices,
// including both directions, both 2300 formations and scoring tolerance.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { applyService, carLenOf } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildStations } from '../src/world/stations';
import { placeCar } from '../src/world/emu';
import { paintedDoorSill } from '../src/world/scenery-pilot-boarding';
import { build2300Car, paint2300Side } from '../src/world/trains/c2300';
import { PLATFORM_TOP } from '../src/world/platform-level';

const sink:any=new Proxy(()=>{}, {get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='data'?new Uint8ClampedArray(4):sink,set:()=>true,apply:()=>sink});
Object.assign(globalThis,{window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},location:{search:''},
 document:{createElement:()=>({width:0,height:0,getContext:()=>sink,style:{}})},matchMedia:()=>({matches:false})});
type Floor = THREE.Mesh<THREE.BoxGeometry>;
const length=carLenOf('commuter-2300'), bogie=length/2-2.85;
const doors=[true,false].map(head=>{
  const geo=build2300Car(head?'head':'mid',length-.5,[]).shell, tex=paint2300Side(length-.5,head,true);
  return [0,1].flatMap(m=>tex.passengerDoors!.map(d=>{
    const p=paintedDoorSill(geo,m,d); assert(p,'missing painted door sill');return p;
  }));
});
const all:number[][]=[];
for(const id of ['mountain','mountain-up']){
 const route=structuredClone(ROUTES[id]), service=applyService(route,'local'), track=buildTrack(route);
 const scene=new THREE.Scene(),events=new EventBus(),camera=new THREE.PerspectiveCamera();
 const ctx={route,track,scene,events,camera,service,rng:createRng(),state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as unknown as GameContext;
 buildStations(ctx);scene.updateMatrixWorld(true);
 const named=(attr:string,value:string)=>{
   const list:Floor[]=[];scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.BoxGeometry&&o.userData[attr]===value)list.push(o as Floor);});
   assert.equal(list.length,1,id+':'+value);return list[0];
 };
 const floor=named('platformStation','極楽橋'), narrow=named('terminalWalkway','island'), full=named('terminalWalkway','entrance');
 const st=route.stations.find(s=>s.name==='極楽橋')!, direction=id==='mountain'?1:-1;
 const end=direction>0?route.extent.to:route.extent.from, platformEnd=direction>0?st.platform.to:st.platform.from;
 const grade=(track.trackAt(st.platform.to).y-track.trackAt(st.platform.from).y)/(st.platform.to-st.platform.from);
 const topAt=(slab:Floor,s:number)=>{
    let p=track.at(s,0,0);
    const inv=slab.matrixWorld.clone().invert(),q=p.clone().applyMatrix4(inv),up=new THREE.Vector3(0,1,0).transformDirection(inv);
    const d=(slab.geometry.parameters.height/2-q.y)/up.y;
    const surface=q.addScaledVector(up,d);
    assert(Math.abs(surface.x)<slab.geometry.parameters.width/2+.001 && Math.abs(surface.z)<slab.geometry.parameters.depth/2+.012,'walkway seam missing '+id+' '+s);
    return p.y+d;
 };
 for(const [s,a,b] of [[platformEnd,floor,narrow],[end+direction*.5,narrow,full]] as const)
   assert(Math.abs(topAt(a,s)-topAt(b,s))<.001,id+' walkway has a step');
 for(const s of [platformEnd,end+direction*.5,end+direction*5]){
    const slab=s===platformEnd?floor:s===end+direction*.5?narrow:full;
    assert(Math.abs(topAt(slab,s)-(track.trackAt(platformEnd).y+grade*(s-platformEnd)+PLATFORM_TOP))<.001,id+' walkway datum');
 }
 assert(Math.abs(narrow.geometry.parameters.width-floor.geometry.parameters.width)<1e-8,'walkway narrows at platform edge');
 assert(Math.abs(full.geometry.parameters.width-15)<1e-8);
 for(const cars of [2,4])for(const delta of [-.3,0,.3]){
   const r=structuredClone(ROUTES[id]);r.services![0].cars=cars;r.services![0].units=cars===2?[2]:[2,2];applyService(r,'local');
   const tr=buildTrack(r),sta=r.stations.find(x=>x.name==='極楽橋')!,side=sta.platform.side==='L'?-1:1;
   const inv=floor.matrixWorld.clone().invert(),up=new THREE.Vector3(0,1,0).transformDirection(inv),g=floor.geometry.parameters;
   const samples:number[][]=[];
   const car=new THREE.Group();
   for(let i=0;i<cars;i++){
     const mid=sta.stopS+delta-(i+.5)*length,flip=i===cars-1?-1:1;
     placeCar(car,tr.pathAt(mid+bogie,0,.38),tr.pathAt(mid-bogie,0,.38));car.updateMatrixWorld(true);
     const dir=new THREE.Vector3(side,0,0).transformDirection(car.matrixWorld).transformDirection(inv);
     for(const p of doors[i===0||i===cars-1?0:1])if(p.x*side*flip>0){
       const q=car.localToWorld(new THREE.Vector3(p.x*flip,p.y,p.z*flip)).applyMatrix4(inv);
       const gap=(-Math.sign(dir.x)*g.width/2-q.x)/dir.x;
       const at=q.clone().addScaledVector(dir,gap);
       assert(Math.abs(at.z)<=g.depth/2+.001,'unmatched door '+id);
       const step=(at.y-g.height/2)/up.y;
       assert(gap>.17&&gap<.20 && step>.02&&step<.04,id+' sill '+gap+' '+step);
       samples.push([gap,step]);all.push([gap,step]);
     }
   }
   assert.equal(samples.length,cars*2,'door sample omitted');
   console.log(id,cars,delta,samples.length,'min/max cm',...([0,1].flatMap(j=>[Math.min(...samples.map(q=>q[j]))*100,Math.max(...samples.map(q=>q[j]))*100])));
 }
}
assert.equal(all.length,72);
console.log('Gokurakubashi: 72 sills, zero missing, connected walkway both directions');
