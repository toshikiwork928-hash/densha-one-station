// Include the other kits in the test. The platform benches, crossing machines and
// waiting passengers are placed by the game and aren't baked into the new GLBs.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../../../src/core/context';
import { lineHits, type platformClearance } from '../../../src/world/platform-clearance';
import { platformPassengers } from '../../../src/world/scenery-pilot-boarding';
import { platformFurniture, groundStation } from '../../../src/world/field/ground-stations';
import { PLATFORM_TOP } from '../../../src/world/platform-level';
import { box, triangles } from '../exercise';
import type { accessProbes } from './access';

type Slab=THREE.Mesh<THREE.BoxGeometry>;
type Access=ReturnType<typeof accessProbes>;
const V=THREE.Vector3;

// The foot crossing is a world-coordinate Float32 grid, the landing is a
// station-local GLB and the track basis rotates on reversal. Cut both actual
// edges at each stake. Cast onto the landing at the road edge as a separate
// check so that overlap in plan cannot conceal a vertical step.
export function landingJoin(ctx:GameContext,group:THREE.Object3D,inv:THREE.Matrix4) {
  const samples=[-1,1].flatMap(side=>Array.from({length:19},(_,i)=>({
    x:side*(7.379+(i-9)*.1),road:[] as THREE.Vector3[],deck:[] as THREE.Vector3[],
  })));
  const surface:THREE.Triangle[]=[];
  const normal=new V();
  function section(o:THREE.Mesh,key:'road'|'deck'){
    triangles(o,inv,t=>{
      const corners=[t.a,t.b,t.c];
      if(!corners.some(p=>Math.abs(p.z+77)<.016&&p.y<.31&&p.y>.046))return;
      if(t.getNormal(normal).y<.97)return;
      if(key==='deck')surface.push(t.clone());
      for(let i=0;i<3;i++){
        const a=corners[i],b=corners[(i+1)%3];
        if(Math.abs(a.z+77)>.016||Math.abs(b.z+77)>.016||a.x===b.x)continue;
        for(const row of samples){
          const f=(row.x-a.x)/(b.x-a.x);
          if(f>=0&&f<=1)row[key].push(a.clone().lerp(b,f));
        }
      }
    });
  }
  section(group.getObjectByName('Shell_KyoshiCrossingStairs') as THREE.Mesh,'deck');
  ctx.scene.traverse(o=>{
    if(o instanceof THREE.Mesh&&o.material.name==='crossing-road')section(o,'road');
  });
  const overlap:number[]=[],rise:number[]=[],ray=new THREE.Ray(new V(),new V(0,-1,0)),hit=new V();
  for(const {x,road,deck} of samples){
    assert.equal(road.length,1);assert.equal(deck.length,1);
    overlap.push(road[0].z-deck[0].z);
    ray.origin.set(x,.6,road[0].z);
    let y=-Infinity;
    for(const t of surface)if(ray.intersectTriangle(t.a,t.b,t.c,true,hit))y=Math.max(y,hit.y);
    rise.push(road[0].y-y);
  }
  assert(overlap.every(v=>v>=.0015&&v<=.0025),ctx.route.id+' crossing seam open');
  assert(rise.every(v=>v>=0&&v<.0005),ctx.route.id+' crossing lip out of tolerance');
  const range=(values:number[])=>[Math.min(...values),Math.max(...values)].map(v=>+(v*1000).toFixed(5));
  return {samples:samples.length,overlapMM:range(overlap),riseMM:range(rise)};
}

export function checkSeating(ctx:GameContext,name:string,slabs:Slab[],inv:THREE.Matrix4,
  clearance:ReturnType<typeof platformClearance>,access?:Access) {
  const frame=groundStation(ctx.scene,name)!;
  const ray=new THREE.Raycaster();
  ray.far=.041;
  let rows=0,feet=0,mm=0,waiting=0,machines=0;
  for (const slab of slabs) {
    const parent=slab.parent!,sx=slab.position.x>0?-1:1;
    const plan=platformFurniture(frame,sx);
    const legs=parent.getObjectByName('station-bench-Shell_Frame') as THREE.InstancedMesh;
    const seats=parent.getObjectByName('station-bench-Shell_Seats') as THREE.InstancedMesh;
    for (const m of [legs,seats]) assert((m?.count??0)===plan.benches.length,
      name+' row count '+sx+' '+[m?.count,plan.benches.length]);
    for (const [i,z] of plan.benches.entries()){
      const mat=new THREE.Matrix4(),seat=new THREE.Matrix4();
      legs.getMatrixAt(i,mat);
      seats.getMatrixAt(i,seat);
      assert(mat.equals(seat)&&mat.determinant()>0);
      assert(new V().setFromMatrixPosition(mat).distanceTo(new V(-sx*5.36,PLATFORM_TOP,z))<.0005);
      assert(new V(1,0,0).transformDirection(mat).x*sx>.9999);
      mat.premultiply(legs.matrixWorld);
      for (const offset of [-.76,.76]) {
        const p=new V(0,0,offset).applyMatrix4(mat);
        ray.set(new V(p.x,p.y+.023,p.z),new V(0,-1,0));
        const floor=ray.intersectObject(slab,false)[0]?.point.y;
        ray.set(new V(p.x,p.y-.023,p.z),new V(0,1,0));
        const bottom=ray.intersectObject(legs,false)[0]?.point.y;
        assert(Math.abs(bottom-floor)<.0005&&Math.abs(floor-p.y)<.0005,name+' floating bench '+[sx,z,offset,bottom,floor]);
        mm=Math.max(mm,(bottom-floor)*1000);
        feet++;
      }
      rows++;
    }
    for (const p of platformPassengers(ctx)) if (p.slab===slab) {
      assert(p.station===name && Math.abs(p.origin.y-PLATFORM_TOP/2)<.0005);
      for(const o of clearance.obstacles(slab))
        assert(!lineHits(p.origin,p.origin,o,.34),name+' waiting '+JSON.stringify([p.origin,o]));
      waiting++;
    }
    const parts:THREE.Mesh[]=[];
    parent.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||o===slab||o.userData.boardingReference)return;
      if(o.userData.stationFixture==='Red'||o.userData.stationFixture==='Blue'||o.geometry.userData.stationEnds)parts.push(o);
      if(access)triangles(o,inv,t=>access.triangle(t,o.name||'static platform'));
    });
    for(const z of plan.machines) {
      const p=parent.localToWorld(new V(-6*sx,PLATFORM_TOP,z));
      ray.set(new V(p.x,p.y-.023,p.z),new V(0,1,0));
      const bottom=ray.intersectObjects(parts,false)[0]?.point.y;
      ray.set(new V(p.x,p.y+.023,p.z),new V(0,-1,0));
      const floor=ray.intersectObject(slab,false)[0]?.point.y;
      assert(Math.abs(bottom-floor)<.0005,name+' vending '+[sx,z,bottom,floor]);
      mm=Math.max(mm,(bottom-floor)*1000);
      machines++;
    }
  }
  assert(waiting>0 && feet===rows*2);
  return {rows,feet,machines,waiting,maxGapMM:+mm.toFixed(3)};
}

export function checkCrossing(ctx:GameContext,inv:THREE.Matrix4,access:Access) {
  const frame=groundStation(ctx.scene,'孝子')!;
  const c=ctx.route.crossings!.find(c=>c.foot && Math.abs((frame.s-c.s)*frame.sign+78.5)<.001)!;
  const g=ctx.scene.getObjectByName('crossing-'+c.id)!;
  const arms=g.children.flatMap(o=>o.children.filter(p=>p instanceof THREE.Group&&p.position.y===1));
  assert(arms.length===2 && !g.getObjectByName('waiting-car'));
  // Real frame listeners include distance culling. Observe the crossing from
  // the landing so that neither the shell nor its close details disappear.
  const saved=ctx.camera.position.clone();
  ctx.camera.position.copy(ctx.track.at(c.s,frame.lat-7*frame.sign,2.8));
  const before=ctx.state.train.s,old=ctx.state.state;
  const transitions:boolean[]=[];
  const off=ctx.events.on('crossing',e=>{
    if(e.id===c.id && transitions.at(-1)!==e.active)transitions.push(e.active);
  });
  // Traverse the road only with lifted arms. Also require actual arm meshes to
  // stop both walking directions while the train occupies the foot crossing.
  ctx.state.state='run';
  function step(s:number,dt:number){
    ctx.state.train.s=s;
    ctx.events.emit('frame',{dt,time:dt,state:'run'});
    g.updateMatrixWorld(true);
    let count=0;
    for(const arm of arms) {
      let stop=false;
      const zone=box(0,1.35,-78.506,11.6,1.90,.472);
      arm.traverse(o=>{if(o instanceof THREE.Mesh)triangles(o,inv,t=>{if(zone.intersectsTriangle(t))stop=true;});});
      if(stop)count++;
    }
    return count;
  }
  assert.equal(step(c.s-750,.1),0);
  assert.equal(step(c.s,2.9),0);
  for(let i=0;i<10;i++)step(c.s,.5);
  assert.equal(step(c.s,.1),2);
  assert.equal(step(c.s+ctx.route.trainLength+10,5),0);
  off();
  assert.deepEqual(transitions,[true,false]);
  ctx.camera.position.copy(saved);
  ctx.state.train.s=before;
  ctx.state.state=old;
  ctx.scene.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    if(o.material.name==='crossing-road'||o.material.color?.getHex()===0x3a3a3a)
      triangles(o,inv,t=>access.triangle(t,'road or rubber'));
  });
  g.traverse(o=>{if(o instanceof THREE.Mesh)triangles(o,inv,t=>access.triangle(t,'crossing mechanism'));});
  return {id:c.id,arms:arms.length,transitions};
}
