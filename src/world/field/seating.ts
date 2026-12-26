import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { cullByDistance } from '../cull';
import { PLATFORM_TOP } from '../platform-level';
import { platformClearance } from '../platform-clearance';
import { stationFootMesh, type StationFoot } from '../station-finish';
import { readFieldGlb } from './hamadera';

type Floor = THREE.Mesh<THREE.BoxGeometry>;
type Row = { x:number; z:number; facing:number; colour:number };
type Part = THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
interface Kit { parts:Part[]; low:boolean; plans:Map<Floor,Row[]> }
const kits=new WeakMap<THREE.Scene,Kit>();

export async function loadSeating(ctx:GameContext,low:boolean) {
  try {
    const root=await readFieldGlb(low ? new URL('./platform-bench-lite.glb.gz',import.meta.url)
                                      : new URL('./platform-bench.glb.gz',import.meta.url));
    const parts:Part[]=[];
    root.traverse(o=>{
      if (!(o instanceof THREE.Mesh)) return;
      const m:THREE.MeshStandardMaterial=o.material.clone();
      o.material=m;
      if (m.map) m.map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
      m.metalness=o.name==='Shell_Seats'?.025:.47;
      m.roughness=o.name==='Shell_Seats'?.37:.55;
      parts.push(o);
    });
    if (!['Shell_Frame','Shell_Seats'].every(key=>parts.some(o=>o.name===key))) throw Error('bench shells');
    kits.set(ctx.scene,{parts,low,plans:new Map()});
  } catch (e) { console.warn('駅の座席は従来の形状を使用します',e); }
}

// Preserve the original anchors, orientation, colour and unloaded fallback.
// Wait for the station solids and stairs before checking the entire footprint.
export function planBench(ctx:GameContext,floors:Floor[],x:number,z:number,facing:number,colour:number) {
  const kit=kits.get(ctx.scene);
  if (!kit) return false;
  const slab=floors.find(f=>Math.abs(x-f.position.x)+.27<f.geometry.parameters.width/2 &&
                            Math.abs(z-f.position.z)+1.08<f.geometry.parameters.depth/2);
  if (slab) {
    if (!kit.plans.has(slab)) kit.plans.set(slab,[]);
    kit.plans.get(slab)!.push({x,z,facing,colour});
  }
  return true;
}

export function installSeating(ctx:GameContext) {
  const kit=kits.get(ctx.scene);
  if (!kit) return;
  const clearance=platformClearance(ctx);
  for (const [slab,plan] of kit.plans) {
    const {width,depth}=slab.geometry.parameters;
    const group=slab.parent!;
    const blocks=clearance.obstacles(slab);
    const rows=plan.filter(r=>{
      const x=r.x-slab.position.x, z=r.z-slab.position.z;
      return Math.abs(x)+.26<width/2-.8 && !blocks.some(o=>o.x0<x+.26 && o.x1>x-.26 && o.z0<z+1.08 && o.z1>z-1.08);
    });
    if (!rows.length) continue;
    const feet:StationFoot[]=[];
    const matrices=rows.map(({x,z,facing})=>{
      for(const d of [-.76,.76]) feet.push({x,z:z+d,w:.33,d:.15});
      return new THREE.Matrix4().makeRotationY(facing<0?Math.PI:0).setPosition(x,PLATFORM_TOP,z);
    });
    for (const part of kit.parts) {
      const detail=part.name.startsWith('Detail_');
      const mesh=new THREE.InstancedMesh(part.geometry,part.material,rows.length);
      mesh.name='station-bench-'+part.name;
      mesh.receiveShadow=!kit.low;
      mesh.castShadow=!kit.low && !detail;
      matrices.forEach((m,i)=>{
        mesh.setMatrixAt(i,m);
        if(part.name==='Shell_Seats') mesh.setColorAt(i,new THREE.Color(rows[i].colour));
      });
      group.add(mesh);
      mesh.updateWorldMatrix(true,false);
      cullByDistance(ctx,mesh,detail?112:185);
    }
    const contact=stationFootMesh(feet,[{x:slab.position.x,z:slab.position.z,w:width,d:depth}]);
    if(contact){group.add(contact);contact.updateWorldMatrix(true,false);cullByDistance(ctx,contact,85);}
  }
  kits.delete(ctx.scene);
}

// A bus stop has no railway platform slab. Use the same baked parts on its paving.
export function plazaSeat(ctx:GameContext,parent:THREE.Group,x:number,y:number,z:number,facing:number) {
  const kit=kits.get(ctx.scene);
  if(!kit)return false;
  for(const part of kit.parts){
    const mesh=new THREE.Mesh(part.geometry,part.name==='Shell_Seats'?part.material.clone():part.material);
    if(part.name==='Shell_Seats')mesh.material.color.setHex(0xdf834f);
    mesh.rotation.y=facing<0?Math.PI:0;
    mesh.position.set(x,y,z);parent.add(mesh);
    mesh.updateWorldMatrix(true,false);
    cullByDistance(ctx,mesh,part.name.startsWith('Detail_')?112:185);
  }
  return true;
}
