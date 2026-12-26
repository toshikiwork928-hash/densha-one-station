import * as THREE from 'three';
import type {GameContext} from '../../src/core/context';
export function probe({scene,track,route}:GameContext){
 const sts=route.stations.filter(x=>!route.id.includes('wakayamako')||['紀ノ川','和歌山市'].includes(x.name));
 const start=sts[0].stopS,end=sts.at(-1)!.stopS;
 const key=(x:number,z:number)=>x*100000+z;
 const cells=new Map<number,{s:number,frame:THREE.Matrix4}[]>();
 let sections=0;
 for(let s=start;s<=end;s+=1){
  const t=track.trackAt(s),p=track.at(s,track.pathLat(s),0);
  const frame=new THREE.Matrix4().makeRotationY(-t.phi).setPosition(p).invert();
  const row={s,frame};sections++;
  for(let x=Math.floor((p.x-2)/8);x<=Math.floor((p.x+2)/8);x++)for(let z=Math.floor((p.z-2)/8);z<=Math.floor((p.z+2)/8);z++){
    const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k)!.push(row);
  }
 }
 const car=new THREE.Box3(new THREE.Vector3(-1.34,1.02,-.55),new THREE.Vector3(1.34,3.95,.55));
 const tri=new THREE.Triangle(),a=new THREE.Vector3(),b=a.clone(),c=a.clone(),m=new THREE.Matrix4();
 const hits=new Map<string,{min:number,max:number,n:number}>();
 let meshes=0,triangles=0,batched=0;
 scene.updateMatrixWorld(true);
 scene.traverse((o:any)=>{
  if(!o.isMesh)return;
  if(o.isBatchedMesh){batched++;return}
  for(let p=o;p;p=p.parent)if(/^(ground|backdrop|coastal-sea|airport-sea|river|catenary-wire)/.test(p.name)||p.userData.clearanceExempt==='rail-stop')return;
  const g=o.geometry,v=g.attributes.position,ix=g.index;
  if(!v)return;
  meshes++;
  const name=[o.parent.name,o.name,o.material?.name,o.material?.color?.getHexString(),o.userData.platformStation].filter(Boolean).join('/');
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh){o.getMatrixAt(j,m);m.premultiply(o.matrixWorld)}else m.copy(o.matrixWorld);
   for(let i=0;i+2<(ix?ix.count:v.count);i+=3){
    triangles++;
    a.fromBufferAttribute(v,ix?ix.getX(i):i).applyMatrix4(m);
    b.fromBufferAttribute(v,ix?ix.getX(i+1):i+1).applyMatrix4(m);
    c.fromBufferAttribute(v,ix?ix.getX(i+2):i+2).applyMatrix4(m);
    const x0=Math.floor(Math.min(a.x,b.x,c.x)/8),x1=Math.floor(Math.max(a.x,b.x,c.x)/8);
    const z0=Math.floor(Math.min(a.z,b.z,c.z)/8),z1=Math.floor(Math.max(a.z,b.z,c.z)/8);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const list=cells.get(key(x,z));if(!list)continue;
      for(const row of list){
        tri.a.copy(a).applyMatrix4(row.frame);tri.b.copy(b).applyMatrix4(row.frame);tri.c.copy(c).applyMatrix4(row.frame);
        if(!car.intersectsTriangle(tri))continue;
        const k=name+'@'+Math.floor(row.s/10)*10;
        if(!hits.has(k))hits.set(k,{min:row.s,max:row.s,n:0});
        const h=hits.get(k)!;h.min=Math.min(h.min,row.s);h.max=Math.max(h.max,row.s);h.n++;
      }
    }
   }
  }
 });
 console.log(JSON.stringify({route:route.id,start,end,sections,meshes,batched,triangles,hits:[...hits]}));
}
