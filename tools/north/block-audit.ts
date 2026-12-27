// Called by delta.mjs on the real scene before the standard clearance walk.
import assert from 'node:assert/strict';
import {platformClearance} from '../../src/world/platform-clearance';
import {Mesh,BoxGeometry,Raycaster,InstancedMesh, Matrix4, Vector3} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {getTerrain} from '../../src/world/terrain';
import type {GameContext} from '../../src/core/context';
import {sectionFrame} from '../../src/world/section-frame';
import {namba} from '../../src/route/routes/namba';
import {PLATFORM_TOP} from '../../src/world/platform-level';
import {nambaFrame} from '../../src/world/namba-frame';

// Match individual placements in the canonical Namba straight. A correct
// total used to hide a missing bay offset by a duplicate in another row.
function checkHall(ctx:GameContext,fixtures:Map<string,Matrix4[]>){
 const reference=nambaFrame(ctx)!.track;
 const take=(name:string,s:number,l:number,h=0,w=1,d=1)=>{
   const row=fixtures.get('NM_'+name)??[],p=reference.at(s,l,h);
   const i=row.findIndex(m=>{
     const scale=new Vector3().setFromMatrixScale(m);
     return new Vector3().setFromMatrixPosition(m).distanceTo(p)<.003
       &&scale.distanceTo(new Vector3(w,1,d))<.0001;
   });
   assert(i>=0,`Namba ${name} missing at ${s}, ${l} (${w} x ${d})`);
   row.splice(i,1);
 };
 // Two west columns start one interval later. The other six islands
 // have short return supports on both sides of the apron. The outer
 // platform has a single apron and no return supports.
 const columns=[-22.7,-12,0,12,24,36,48,60,70.7];
 for(const l of columns)for(let s=l<0?9820:9800;s<=10020;s+=20)
   take('Capital',s,l,PLATFORM_TOP);
 for(const l of [2.52,14.52,26.52,38.52,50.52,62.52,70.19]){
   take('Capital',9780,l,PLATFORM_TOP,.687,.687);
   take('Apron',9780,l);
   if(l<70){
     take('Capital',l<3?9774.69:9772.29,l,PLATFORM_TOP,.636,.636);
     take('Capital',9788.26,l-.08,PLATFORM_TOP,.83,.931);
   }
 }
 for(const l of [14.52,38.52,62.52])take('Brace',9782.614,l+.662);
 // The first three ceiling strips stop at the recessed roof edge.
 for(let s=9770;s<=9930;s+=20){
   const cuts=s<9820?[-8.86,...columns.slice(2),74]:[-26,...columns,74];
   for(let j=1;j<cuts.length;j++)
     take('Soffit',s,(cuts[j-1]+cuts[j])/2,0,(cuts[j]-cuts[j-1])/12);
 }
 for(const [name,row] of fixtures)assert.equal(row.length,0,`unmatched ${name}`);
}

export function audit(ctx:GameContext){
 const {scene,route,track}=ctx,t=getTerrain(ctx);
 const frame=sectionFrame(namba,route)!;
 const edges=[110,1710,3210,4210,4810,6010,6910,8510,9910].map(frame.mapS);
 const counts=Array(8).fill(0),parts:Record<string,number>={};
 const hall=new Map(['NM_Capital','NM_Apron','NM_Brace','NM_Soffit'].map(name=>[name,[] as Matrix4[]] as const));
 const yards:OBB[]=[],feet:OBB[]=[];
 const ranges=Array.from({length:8},()=>[0,0,0]);
 const houses:OBB[]=[],sky:OBB[]=[],beds:OBB[]=[];
 const points=Array.from({length:Math.ceil(track.length/2)},(_,j)=>track.trackAt(j*2));
 let groundMiss=0,buildingContacts=0,badFeet=0,hallGap=0;
 scene.updateMatrixWorld(true);
 const floors:Mesh<BoxGeometry>[]=[];
 let fixtures=0;
 scene.traverse(o=>{
   if(o.name==='north-fixture-clearance')o.userData.boardingReference=true;
   if(o instanceof Mesh&&o.geometry instanceof BoxGeometry&&o.userData.platformStation)
     floors.push(o as Mesh<BoxGeometry>);
 });
 const fixed=platformClearance(ctx);
 const stationBoxes:OBB[]=[];
 scene.traverse(o=>{
  if(!(o instanceof InstancedMesh)||!o.name.startsWith('North_Shell_'))return;
  const name=o.name.slice('North_Shell_'.length);
  parts[name]=(parts[name]??0)+o.count;
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
  for(let i=0;i<o.count;i++){
   const m=new Matrix4();o.getMatrixAt(i,m);
   const world=m.clone().premultiply(o.matrixWorld);
   hall.get(name)?.push(world);
   const pos=new Vector3().setFromMatrixPosition(world);
   const box=new OBB().fromBox3(g.boundingBox!).applyMatrix4(world);
   box.center.copy(g.boundingBox!.getCenter(new Vector3()).applyMatrix4(world));
   const groundPart=['Paving','Plinth','Yard'].indexOf(name);
   if(groundPart>=0){
    if(name==='Yard')yards.push(box);
    if(name==='Plinth')feet.push(box);
    let s=0,d=Infinity;
    points.forEach((p,j)=>{const q=(p.x-pos.x)**2+(p.z-pos.z)**2;if(q<d){d=q;s=j*2}});
    const p=track.trackAt(s),l=(pos.x-p.x)*p.rx+(pos.z-p.z)*p.rz;
    if(Math.abs(pos.y-t.terrainY(s,l))>.035)groundMiss++;
    for(let j=0;j<8;j++)if((edges[j]-s)*(edges[j+1]-s)<=0)ranges[j][groundPart]++;
   }
   if(name==='NM_Post'||name==='NM_Cover'||name==='NM_Knee'){
    const g0=g.boundingBox!.clone().applyMatrix4(m);
    const h=name==='NM_Post'?PLATFORM_TOP:name==='NM_Cover'?4.594:5.57;
    if(Math.abs(g0.min.y-h)>.01||g0.max.y>9.70)hallGap++;
   }
   if(name==='Sky')sky.push(box);
   if(name==='Terrace')beds.push(box);
   if(name==='Bench'||name==='Vending'){
    stationBoxes.push(box);
    const a=g.boundingBox!.clone().applyMatrix4(m);
    const slab=floors.find(f=>f.parent===o.parent&&Math.abs(m.elements[12]-f.position.x)+box.halfSize.x<=f.geometry.parameters.width/2&&
      Math.abs(m.elements[14]-f.position.z)+box.halfSize.z<=f.geometry.parameters.depth/2);
    if(!slab||Math.abs(a.min.y-PLATFORM_TOP)>.001){badFeet++;continue;}
    const hits=fixed.obstacles(slab).filter(q=>q.x0<a.max.x-slab.position.x-.005&&q.x1>a.min.x-slab.position.x+.005&&
      q.z0<a.max.z-slab.position.z-.005&&q.z1>a.min.z-slab.position.z+.005);
    if(hits.length){fixtures++; console.log('fixture',slab.userData.platformStation,name,m.elements[12],m.elements[14],hits.length)}
   }
   if(name==='Tenga'||name==='Shin'){
    const b=g.boundingBox!.clone().applyMatrix4(m);
    if(Math.abs(b.min.y-1.10)>.01||b.max.y>9.3)hallGap++;
   }
   if(!/^(Hip|Tile|Flat|Estate|Court|Tower|Arcade|High|Office|NM_Row|NM_Gallery|NM_BrickFlats|NM_Rental)$/.test(name))continue;
   for(const other of houses)if(box.intersectsOBB(other))buildingContacts++;
   houses.push(box);
   let s=0,d=Infinity;
   points.forEach((p,j)=>{const q=(p.x-pos.x)**2+(p.z-pos.z)**2;if(q<d){d=q;s=j*2}});
   const p=track.trackAt(s),l=(pos.x-p.x)*p.rx+(pos.z-p.z)*p.rz;
   const y=t.terrainY(s,l);
   if(box.center.y-box.halfSize.y>y+.03||pos.y<y-.16)groundMiss++;
   for(let j=0;j<8;j++)if((edges[j]-s)*(edges[j+1]-s)<=0)counts[j]++;
  }
 });
 function pairs(rows:OBB[]){
  return rows.reduce((n,b,i)=>n+rows.slice(i+1).filter(q=>b.intersectsOBB(q)).length,0);
 }
 if(process.env.DIAG){
  for(const [s,l] of [[910,-1.9],[910,-1.31],[910,-1],[910,-.8],[910,-.45],[4510,1.1],[9210,-1.1]]){
    const a=track.at(s,s===4510?9.4:0,3.35),v=track.at(s+30,l*30,2.4).sub(a).normalize();
    const ray=new Raycaster(a,v,8,180);ray.camera=ctx.camera;const hits=ray.intersectObjects(scene.children,true);
    console.log('RAY',s,l,hits.slice(0,3).map(h=>{
      const p=track.trackAt(s),dx=h.point.x-p.x,dz=h.point.z-p.z;
      return [s+Math.round(dx*p.rz-dz*p.rx),Math.round(dx*p.rx+dz*p.rz),h.object.name,(h.object as any).material?.name]
    }));
  }
 }
 scene.traverse(o=>{if(o.name==='north-fixture-clearance')delete o.userData.boardingReference});
 const contacts=(a:OBB[],b:OBB[])=>a.reduce((sum,o)=>sum+b.filter(p=>p.intersectsOBB(o)).length,0);
 const ground={ranges,yards:pairs(yards),yardFeet:contacts(yards,feet),yardHouse:contacts(yards,houses),footHouse:contacts(feet,houses),groundMiss};
 console.log('GROUND',JSON.stringify(ground));
 for(const n of [ground.yards,ground.yardFeet,ground.yardHouse,ground.footHouse])assert.equal(n,0);
 ranges.forEach((row,i)=>assert(row.every(n=>[0,2,3,4].includes(i)?n>0:n===0)));
 const stats={fixtures,fixturePairs:pairs(stationBoxes),route:route.id,parts,counts,groundMiss,buildingContacts,badFeet,hallGap,skyContacts:pairs(sky),bedContacts:pairs(beds)};
 console.log('NORTH_AUDIT',JSON.stringify(stats));
 assert(counts.every(n=>n>0),'No northern buildings in at least one section');
 for(const [key,n] of Object.entries({fixtures,fixturePairs:stats.fixturePairs,groundMiss,buildingContacts,badFeet,hallGap,skyContacts:stats.skyContacts,bedContacts:stats.bedContacts}))
   assert.equal(n,0,key);
 assert(parts.Tenga&&parts.Terrace&&parts.Bench);
 if(parts.NM_Cover){
   checkHall(ctx,hall);
   for(const [name,count] of Object.entries({Cover:36,Glazing:24,Fascia:6,Post:34,Arm:22,
     Nose:7,West:1,East:1,RoofLot:1,Vault:50,
     Parks:1,Residence:1,ParkTower:1,Concourse:1,WestGate:1}))
     assert.equal(parts['NM_'+name],count,name);
   assert(parts.NM_Knee>=12&&!parts.Shin&&!parts.Sky&&!parts.End);
 }else assert(parts.Shin&&parts.Sky);
}
