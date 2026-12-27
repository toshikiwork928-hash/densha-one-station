// Only used by sites.mjs. Read coordinates from the actual instanced meshes.
// Capture the boxes prior to batching so the support tests see their exact OBB.
import assert from 'node:assert/strict';
import gardens from '../../src/world/field/namba-garden.json';
import {Matrix4,Vector3,InstancedMesh,type Scene} from 'three';

const roofs:Matrix4[]=[],walls:Matrix4[]=[];
export function support(m:Matrix4,color:number){
  if(color===0x4f8f45)roofs.push(m.clone().invert());
  if(color===0xd9d1c0)walls.push(m.clone().invert());
}
export function districtAudit(scene:Scene){
 const bases:Record<string,Matrix4[]>={Tree:[],End:[],Terrace:[],Shelter:[],Plaza:[]};
 for(const k of Object.keys(gardens))bases["NM_"+k]=[];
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
 // sites.mjs installs only the north and seating kits. In that scene
 // each locally baked garden root receives one North_Shell_Tree. Match
 // their real parent matrices and origins one to one across the two LODs.
 let planted=0;
 if(bases.NM_Parks.length){
   const unmatched=new Set(bases.Tree);
   for(const [name,roots] of Object.entries(gardens)){
     const group=bases['NM_'+name];assert.equal(group.length,1,name);
     const inv=group[0].clone().invert();
     for(const [x,y,z] of roots){
       const root=new Vector3(Number(x),Number(z),-Number(y));
       const tree=Array.from(unmatched).find(m=>local(m,inv).distanceTo(root)<.01);
       assert(tree,name+' missing tree '+root.toArray());unmatched.delete(tree);planted++;
     }
   }
   assert(gardens.Parks.length>200);assert(!ends&&!parkTrees&&!onRoof);
 }else assert(ends>0&&parkTrees>0);
 console.log('BASES',JSON.stringify({parkTrees,mallTrees,onRoof,onVerge,shelters,ends,planted}));
 assert.equal(parkTrees+mallTrees+planted,bases.Tree.length);
 assert.equal(onRoof+onVerge,bases.Terrace.length);
 assert.equal(shelters,8);
 assert.equal(ends,bases.End.length);
 assert.equal(mallTrees,12);
}
