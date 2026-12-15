// Sample the emitted carriageway and sidewalk, including physical obstructions. No GPU needed.
import { RoadSurface } from './road-clearance-qa';
import { buildSakuragaokaEntries, sakuragaokaEntries } from '../src/world/sakuragaoka-access';
import { buildTown } from '../src/world/town-jp';
import { buildStation } from '../src/world/stations';
import { createRng } from '../src/core/rng';
import type { GameContext } from '../src/core/context';
import { buildTrack } from '../src/route/track';
import { Scene, Matrix4, Vector3, PerspectiveCamera } from 'three';
import { sakuragaoka as route } from '../src/route/routes/sakuragaoka';
import { EventBus } from '../src/core/events';
import { GeoBatch, P } from '../src/world/batch';
import { getTerrain } from '../src/world/terrain';
import assert from 'node:assert/strict';
const sink:any = new Proxy(()=>{},{get:(_,k)=>k==='data'?new Uint8ClampedArray(4):sink,set:()=>true,apply:()=>sink});
Object.assign(globalThis,{window:{innerWidth:393,innerHeight:850,devicePixelRatio:1},document:{createElement:()=>({getContext:()=>sink,style:{}})},location:{search:''},matchMedia:()=>({matches:true})});
const track=buildTrack(route),ctx={track,route,scene:new Scene(),events:new EventBus(),camera:new PerspectiveCamera(),rng:createRng(12345),light:{night:0,tunnel:0},state:{train:{s:190}}} as GameContext;
const terrain=getTerrain(ctx);
const surface=new RoadSurface(), walk=new RoadSurface(), forecourt=new RoadSurface();
const bodies: [Matrix4,number,number,number,number,number,number][]=[];
const stationPlazas: Matrix4[]=[];
const tris=GeoBatch.prototype.addTris, add=GeoBatch.prototype.add;
GeoBatch.prototype.addTris=function(key,vertices,color){
  if(color===0xc4c1b7)walk.add(vertices);
  if(key==='road')surface.add(vertices);
  tris.call(this,key,vertices,color);
}
GeoBatch.prototype.add=function(key,part,m,color){
 if(part===P.plane&&color===0x6a6c70)stationPlazas.push(m.clone());
 if(key==='body'&&(part===P.box||part===P.boxB||part===P.gable||part===P.cyl6)){
  const t=this.parent?new Matrix4().multiplyMatrices(this.parent,m):m;
  bodies.push([t.clone().invert(),part===P.boxB?0:-.5,part===P.boxB?1:.5,t.elements[12],t.elements[14],1+Math.abs(t.elements[0])+Math.abs(t.elements[8]),1+Math.abs(t.elements[2])+Math.abs(t.elements[10])]);
 }
 add.call(this,key,part,m,color);
}
for (const sta of route.stations) {
  const g=buildStation(ctx,sta,'前駅','次駅');
  g.updateMatrixWorld(true);
  const m=g.matrixWorld.clone().multiply(stationPlazas.at(-1)!);
  const v=(x:number,y:number)=>new Vector3(x,y,0).applyMatrix4(m).toArray();
  forecourt.add([...v(-.5,-.5),...v(-.5,.5),...v(.5,.5),...v(-.5,-.5),...v(.5,.5),...v(.5,-.5)]);
}
// The station's batch is in local coordinates. For obstruction checks we track town-world batches.
bodies.length=0;
buildTown(ctx);
let before=0,after=0,blocks=0,checks=0;
const probe=(side:number,now:boolean)=>{
 for(const points of sakuragaokaEntries(ctx)){
  for(let i=1;i<points.length;i++){
   const[a,b]=[points[i-1],points[i]];
   for(let j=0;j<8;j++){
    const f=(j+.5)/8,s=a[0]+(b[0]-a[0])*f,l=a[1]+(b[1]-a[1])*f+side,p=track.at(s,l,0);
    p.y=terrain.terrainY(s,l)+(side>2?.122:.091);
    checks++;
    if((side>2?walk:surface).at(p,.02)===undefined){if(now)after++;else before++;}
    if(now) for (const [m,lo,hi,cx,cz,rx,rz] of bodies) if(Math.abs(p.x-cx)<rx&&Math.abs(p.z-cz)<rz&&[.1,.6,1.2,1.8,2.3].some(y=>{
      const q=p.clone().add(new Vector3(0,y,0)).applyMatrix4(m);return Math.abs(q.x)<.5&&Math.abs(q.z)<.5&&q.y>lo&&q.y<hi;
    })){blocks++; break;}
   }
  }
 }
};
for(const l of [-1.4,0,1.4,2.2,2.7,3.2])probe(l,false);
buildSakuragaokaEntries(ctx);
for(const l of [-1.4,0,1.4,2.2,2.7,3.2])probe(l,true);
let plazaStep = 0;
for (const points of sakuragaokaEntries(ctx)) {
  const [f0,l0] = points[0], [f1,l1] = points.at(-1)!;
  for (const l of [-1.5,0,1.5]) {
    const before = track.at(f0-.15,l0+l,.09), join = track.at(f0+.1,l0+l,.09);
    const existing = surface.at(before,.025), access = surface.at(join,.025);
    assert.ok(existing !== undefined && access !== undefined, 'missing connection to existing street');
    assert.ok(Math.abs(existing-access)<=.06, 'step in the local street');
  }
  for (const l of [-1.5,0,1.5,2.2,2.7,3.2]) {
    // Look up the two rendered surfaces. A plane at a different floor level is not a valid junction.
    const q=track.at(f1-.1,l1+l,0);
    q.y=terrain.terrainY(f1-.1,l1+l);
    const court=forecourt.at(q,.16);
    const access=(l>2?walk:surface).at(q,.16);
    assert.ok(court !== undefined && access !== undefined, 'connector fails to reach rendered station plaza');
    plazaStep=Math.max(plazaStep,Math.abs(court-access));
  }
}
assert.ok(plazaStep <= .06, 'vertical step at the station forecourt: '+plazaStep);
console.log({probes:checks/2,beforeUnpaved:before,afterUnpaved:after,obstructions:blocks,plazaStep:+plazaStep.toFixed(3)});
assert.ok(before > 1500);
assert.equal(after,0);
assert.equal(blocks,0);
