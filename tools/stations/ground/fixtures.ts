// Inspect actual lettering, supports, lamp sources and gate faces in station coordinates.
// Run for the same four main conditions as the boarding tests.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../../../src/core/context';
import plans from '../../../src/world/field/ground-stations.json';
import { groundLighting } from '../../../src/world/field/ground-stations';
import { createNightLights } from '../../../src/env/night-lights';
import { triangles } from '../exercise';

type Name=keyof typeof plans;
const V=THREE.Vector3;
const mm=(m:number)=>+(1000*m).toFixed(3);
const gates:Record<Name,[number,number,number,boolean,number[]][]>={
  忠岡:[[12.774,108.333,.243,true,[107.351,108.416,109.425]],[-10.592,109.994,.243,false,[-11.532,-10.512,-9.584]]],
  和泉大宮:[[11.106,108.158,.81,false,[10.046,11.058,12.189]],[-15.373,108.449,1.01,false,[-16.382,-15.453,-14.329]]],
  孝子:[[-11.099,-65.471,1.51,true,[-65.979,-64.828]]],
};

export function fixtureCheck(ctx:GameContext,group:THREE.Object3D,name:Name) {
  const plan=plans[name], inv=group.matrixWorld.clone().invert();
  const shell=group.children.filter(o=>o.name.startsWith('Shell_'));
  const labels=group.getObjectByName('StationLabels') as THREE.Mesh;
  const ray=new THREE.Raycaster();
  function cast(point:THREE.Vector3,d:THREE.Vector3,range:number){
    ray.ray.origin.copy(point).applyMatrix4(group.matrixWorld);
    ray.ray.direction.copy(d).transformDirection(group.matrixWorld);
    ray.far=range;
    const hit=ray.intersectObjects(shell,false)[0];
    assert(hit,name+' missing support '+point.toArray()+' '+d.toArray());
    return hit.distance;
  }
  const lettering:Array<{id:string;origin:THREE.Vector3;w:number;h:number;side:THREE.Vector3;normal:THREE.Vector3}>=[];
  const {position:p,normal:n}=labels.geometry.attributes;
  assert.equal(p.count,plan.signs.length*6);
  for(let i=0;i<p.count;i+=6){
    const normal=new V().fromBufferAttribute(n,i);
    const size=new THREE.Box3();
    for(let k=i;k<i+6;k++)size.expandByPoint(new V().fromBufferAttribute(p,k));
    const [key,x,z,y,width,height]=plan.signs[i/6];
    const origin=size.getCenter(new V());
    assert(origin.distanceTo(new V(+x,+y,+z))<.0001);
    const span=size.getSize(new V());
    assert(Math.abs(Math.hypot(span.x,span.z)-Number(width))<.0001&&Math.abs(span.y-Number(height))<.0001);
    lettering.push({id:String(key),origin,w:+width,h:+height,side:new V(normal.z,0,-normal.x),normal});
  }
  let boards=0;
  ctx.scene.traverse(m=>{
    if(!(m instanceof THREE.Mesh)||m.name!=='StationName_'+name)return;
    const local=inv.clone().multiply(m.matrixWorld);
    const origin=new V().setFromMatrixPosition(local);
    const normal=new V(0,0,1).transformDirection(local);
    assert(normal.x*Math.sign(origin.x)<-.9999);
    const {width:w,height:h}=m.geometry.parameters;
    lettering.push({id:m.name,origin,w,h,side:new V(1,0,0).transformDirection(local),normal});
    boards++;
  });
  assert.equal(boards,plan.boards.length);
  if(name==='忠岡'){
    // An entering passenger at the east gate turns north, an exiting passenger
    // at the west gate turns south. The hanging board faces the fare-paid side.
    const plate=(id:string,dx:number,x:number)=>lettering.some(m=>
      m.id===id && Math.abs(m.origin.x-x)<.01 && m.normal.x*dx>.999);
    const pier=lettering.find(m=>m.id==='taNamba');
    assert(pier && pier.normal.z>.999 && pier.origin.x> -9.054 && pier.origin.z>111.566);
    assert(plate('platformRight',1,8.957) && plate('exitRight',-1,-8.935));
    assert(plate('exit',-1,15.2625) && !plate('exit',1,8.957));
  } else if(name==='和泉大宮'){
    const pair=lettering.filter(m=>m.id==='taxi');
    assert(pair.length===2 && pair[0].normal.dot(pair[1].normal)<-.999);
    assert(pair.some(m=>m.normal.x<-.38 && m.normal.z>.92 && m.origin.z>118));
    // Looking along +Z from the ramp landing, the gate is to the right (-X).
    assert(lettering.some(m=>m.id==='exitRight' && m.normal.z<-.999 &&
      Math.abs(m.origin.z-103.276)<.01 && m.side.x<-.999 && m.origin.x>-13.6));
    for(const s of [-1,1]){
      const panel=lettering.filter(m=>m.origin.x*s>0 && Math.abs(m.origin.z-70)<.06);
      assert(panel.length===2 && panel.some(m=>m.id==='exitAhead' && m.normal.z<-.999));
      assert(panel.some(m=>m.id===(s>0?'toward1':'toward2') && m.normal.z>.999));
    }
  } else {
    const front=lettering.find(m=>m.id==='kyGate');
    const reverse=lettering.find(m=>m.id==='exit');
    const ticket=lettering.find(m=>m.id==='certificate');
    assert(front && reverse && ticket && front.normal.x<-.999 && reverse.normal.x>.999);
    assert(ticket.normal.x<-.999 && ticket.origin.x<-12 && ticket.origin.z<-66.77);
    assert(lettering.some(m=>m.id==='kyOne' && m.normal.z<-.999 && m.origin.x>6));
    // Crossing pavement is a stock object that goes beyond the stairs. The
    // gate to the public side is in the building. Check both blocked returns
    // at the ends of the paid passage, including the rail towards the street.
    for(const [s,x] of [[1,8.859],[-1,-13.489]]){
      const d=cast(new V(x-s*.55,.812,-78.461),new V(s,0,0),.57);
      assert(d>.51 && d<.55);
      const n=cast(new V(s*7.36,.812,-79.33),new V(0,0,-1),.596);
      assert(n>.54 && n<.58);
    }
  }
  let maxBacking=0;
  for(const {id,origin,side,normal,w,h} of lettering){
    const reverse=normal.clone().negate();
    for(const [u,v] of [[0,0],[-.456,.427],[.456,.427],[-.456,-.427],[.456,-.427]]){
      const P=origin.clone().addScaledVector(side,u*w);
      P.y+=v*h;
      // The first face must be the physical sign box just behind the text.
      const d=cast(P.clone().addScaledVector(normal,.041),reverse,.05)-.041;
      assert(d>.001&&d<.006,name+' '+id+' covered, detached or coplanar '+mm(d)+' mm at '+P.toArray());
      maxBacking=Math.max(maxBacking,d);
    }
  }
  // Check the narrowest horizontal band occupied by each gate in both quality levels.
  // Project only the gate-height triangles entirely within the device row. Measure
  // between actual housings, paddles, reading heads and feet instead of centrelines.
  const lanes:number[][]=[];
  for(const [x,z,y,turned,centres] of gates[name]){
    const intervals:number[][]=[];
    for(const mesh of shell){
      if(!(mesh instanceof THREE.Mesh))continue;
      triangles(mesh,inv,t=>{
        const vs=[t.a,t.b,t.c];
        if(vs.every(v=>v.y<=y+.06))return; // Tactile strips are walking surfaces.
        if(vs.some(v=>v.y<y-.001||v.y>y+1.19||Math.abs(turned?v.x-x:v.z-z)>.878))return;
        const q=vs.map(v=>turned?v.z:v.x);
        if(Math.max(...q)-Math.min(...q)>.4)return;
        intervals.push([Math.min(...q),Math.max(...q)]);
      });
    }
    const widths=centres.map(mid=>{
      let a=-Infinity,b=Infinity;
      for(const [l,r] of intervals){
        if(r<mid)a=Math.max(a,r);
        else if(l>mid)b=Math.min(b,l);
        else assert.fail(name+' gate centre blocked '+[l,mid,r]);
      }
      const width=b-a;
      assert(Number.isFinite(width)&&width>.53&&width<1.07,name+' gate '+[a,mid,b]);
      return mm(width);
    });
    if(name==='和泉大宮')assert(Math.abs(Math.max(...widths)-960)<30);
    lanes.push(widths);
  }
  const lighting=groundLighting(ctx.scene,name);
  assert(lighting&&lighting.pools.length===plan.bays.length&&lighting.pos.length===2);
  for(const [x,z,y] of plan.bays){
    const d=cast(new V(x,y-.06,z),new V(0,1,0),.068);
    assert(Math.abs(d-.06)<.0005,'lamp and pool mismatch '+[name,x,z,y,d]);
  }
  for(const p of lighting.pos){
    const d=cast(p.clone().applyMatrix4(inv),new V(0,1,0),.085);
    assert(Math.abs(d-.08)<.0005);
  }
  return {boards,labels:plan.signs.length,maxInkOffsetMM:mm(maxBacking),lanesMM:lanes,litBays:plan.bays.length};
}

// Inspect the environment system as well as the GLB. The legacy floating
// fixture array must not double up the visible light sources at these stations.
export function checkLighting(ctx:GameContext,names:Name[],fallback:boolean) {
  const start=ctx.scene.children.length;
  const lighting=createNightLights(ctx);
  const parts=ctx.scene.children.slice(start);
  const bulbs=parts.filter(m=>m instanceof THREE.InstancedMesh&&m.material instanceof THREE.MeshBasicMaterial
    &&m.geometry instanceof THREE.BoxGeometry) as THREE.InstancedMesh[];
  const lights=parts.filter(m=>m instanceof THREE.PointLight) as THREE.PointLight[];
  assert(bulbs.length===1&&lights.length===2);
  const matrix=new THREE.Matrix4();
  const saved=ctx.state.train.s;
  for(const name of names){
    const {from,to}=ctx.route.stations.find(s=>s.name===name)!.platform;
    const sc=(from+to)/2;
    ctx.state.train.s=sc-60;
    lighting.update(1,0);
    const reference=ctx.track.at(sc,2,4.1);
    const group=ctx.scene.getObjectByName('StationPilot_'+name);
    let found=0;
    for(let i=0;i<bulbs[0].count;i++){
      bulbs[0].getMatrixAt(i,matrix);
      const p=new V().setFromMatrixPosition(matrix);
      if(p.distanceTo(reference)<(to-from)/2)found++;
    }
    if(fallback)assert(found>0);
    else {
      assert(group&&found===0,name+' duplicate platform lights '+found);
      const expected=groundLighting(ctx.scene,name)!;
      for(let k=0;k<2;k++)assert(lights[k].position.distanceTo(expected.pos[k])<.0001);
    }
  }
  ctx.state.train.s=saved;
}
