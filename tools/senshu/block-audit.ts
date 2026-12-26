import assert from 'node:assert/strict';
import {InstancedMesh, Matrix4, Vector3} from 'three';
import {OBB} from 'three/addons/math/OBB.js';
import {getTerrain} from '../../src/world/terrain';
import type {GameContext} from '../../src/core/context';

export function audit(ctx:GameContext){
 const {scene,route,track}=ctx,t=getTerrain(ctx);
 const banks=scene.children.filter(o=>o.name==='Shell_SenshuBank');
 console.log('bank panels',banks.map(o=>[o.userData.chainage,...o.userData.banks]));
 console.log('water',scene.children.filter((o:any)=>o.name==='river'&&o.material.name==='Senshu-Estuary').length);
 assert(banks.length===(route.id.startsWith('kishiwada')?2:3)&&banks.every(o=>Math.min(...o.userData.banks)>0));
 const edges=route.stations.map(x=>(x.platform.from+x.platform.to)/2);
 const counts=Array.from({length:edges.length-1},()=>({land:0,river:0,deck:0,station:0}));
 const parcels:OBB[]=[],spans:OBB[]=[],stations:OBB[]=[];
 const points=Array.from({length:Math.ceil(track.length/2)},(_,j)=>track.trackAt(j*2));
 let misses=0,max=0;
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!(o instanceof InstancedMesh)||!o.name.startsWith('North_Shell_'))return;
  const name=o.name.slice('North_Shell_'.length);
  const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
  for(let i=0;i<o.count;i++){
   const m=new Matrix4();o.getMatrixAt(i,m);
   const world=m.clone().premultiply(o.matrixWorld);
   const pos=new Vector3().setFromMatrixPosition(world);
   const box=new OBB().fromBox3(g.boundingBox!).applyMatrix4(world);
   box.center.copy(g.boundingBox!.getCenter(new Vector3()).applyMatrix4(world));
   let s=0,d=Infinity;
   points.forEach((p,j)=>{const q=(p.x-pos.x)**2+(p.z-pos.z)**2;if(q<d){d=q;s=j*2}});
   const p=track.trackAt(s),l=(pos.x-p.x)*p.rx+(pos.z-p.z)*p.rz;
   const j=edges.findIndex(v=>s<v);
   const group=counts[j<0?counts.length-1:Math.max(j-1,0)];
   if(name==='Wall'||name==='River'){
     spans.push(box);if(name==='River')group.river++;else group.deck++;
   }else if(['Ash','Enamel','Ivory','Shin'].includes(name)){
     stations.push(box);group.station++;
   }else{
     parcels.push(box);group.land++;
     const miss=Math.abs(pos.y-t.terrainY(s,l));max=Math.max(max,miss);
     if(miss>.09)misses++;
   }
  }
 });
 let contacts=0;
 for(const [i,box] of parcels.entries()){
   for(const other of [...parcels.slice(i+1),...spans,...stations])if(box.intersectsOBB(other))contacts++;
 }
 for(const [i,box] of stations.entries())for(const other of stations.slice(i+1))if(box.intersectsOBB(other))contacts++;
 console.log(counts,{max,contacts,misses,parcels:parcels.length,spans:spans.length,stations:stations.length});
 assert(!contacts&&!misses);
}
