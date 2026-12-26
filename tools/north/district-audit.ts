// Only used by sites.mjs. Read coordinates from the actual instanced meshes.
// Capture the boxes prior to batching so the support tests see their exact OBB.
import assert from 'node:assert/strict';
import {Matrix4,Vector3,InstancedMesh,type Scene} from 'three';

const roofs:Matrix4[]=[],walls:Matrix4[]=[];
export function support(m:Matrix4,color:number){
  if(color===0x4f8f45)roofs.push(m.clone().invert());
  if(color===0xd9d1c0)walls.push(m.clone().invert());
}
export function districtAudit(scene:Scene){
 const bases:Record<string,Matrix4[]>={Tree:[],End:[],Terrace:[],Shelter:[],Plaza:[]};
 scene.traverse(o=>{
  if(!(o instanceof InstancedMesh)||!o.name.startsWith('North_Shell_'))return;
  const list=bases[o.name.slice('North_Shell_'.length)];
  if(list)for(let i=0;i<o.count;i++){
   const m=new Matrix4();o.getMatrixAt(i,m);list.push(m.premultiply(o.matrixWorld));
  }
 });
 const tiles=bases.Plaza.map(m=>m.clone().invert()),beds=bases.Terrace.map(m=>m.clone().invert());
 const local=(m:Matrix4,base:Matrix4)=>new Vector3().setFromMatrixPosition(m).applyMatrix4(base);
 const roof=(m:Matrix4)=>roofs.some(b=>{
  const p=local(m,b);
  return Math.abs(p.x)<.5&&Math.abs(p.z)<.5&&Math.abs(p.y-.5)<.005;
 });
 const tile=(m:Matrix4,x:number,y:number,w:number)=>tiles.some(b=>{
  const p=local(m,b);
  return Math.abs(p.x-x)<w&&Math.abs(p.z)<5.57&&Math.abs(p.y-y)<.002;
 });
 const parkTrees=bases.Tree.filter(roof).length;
 const mallTrees=bases.Tree.filter(m=>beds.some(b=>{
  const p=local(m,b);
  return Math.hypot(p.x,p.z)<.01&&p.y>.34&&p.y<.4;
 })).length;
 const onRoof=bases.Terrace.filter(roof).length;
 const onVerge=bases.Terrace.filter(m=>tile(m,1,.122,.34)).length;
 const shelters=bases.Shelter.filter(m=>tile(m,10,.102,.61)).length;
 const ends=bases.End.filter(m=>walls.some(b=>{
  const p=local(m,b);
  return Math.abs(p.x)<.0002&&Math.abs(Math.abs(p.z)-.5)<.0002&&Math.abs(p.y)<.5;
 })).length;
 console.log('BASES',JSON.stringify({parkTrees,mallTrees,onRoof,onVerge,shelters,ends}));
 assert.equal(parkTrees+mallTrees,bases.Tree.length);
 assert.equal(onRoof+onVerge,bases.Terrace.length);
 assert.equal(shelters,8);
 assert.equal(ends,bases.End.length);
 assert(ends>0&&mallTrees===12&&parkTrees>0);
}
