import * as THREE from 'three';
import type {GameContext} from '../../core/context';
import {readFieldGlb, fieldMaterials} from '../field/hamadera';

type Module='Vending'|'Plate'|'Soffit'|'Wall'|'Bench'|'Bridge'|'Balcony'|'Bay';
type Group={name:Module; matrices:THREE.Matrix4[]; parent:THREE.Object3D};
type Kit={low:boolean; meshes:Map<string,THREE.Mesh>; groups:Map<string,Group>};
const kits=new WeakMap<THREE.Scene,Kit>();

export async function loadNorth(ctx:GameContext,low:boolean) {
  if(!ctx.route.coastalLandmarks?.some(m=>m.label==='大和川橋梁'))return;
  try {
    const root=await readFieldGlb(low ? new URL('../field/north-city-lite.glb.gz',import.meta.url)
                                  : new URL('../field/north-city.glb.gz',import.meta.url));
    const meshes=new Map<string,THREE.Mesh>(),materials=new Set<THREE.MeshStandardMaterial>();
    root.traverse(o=>{
      if(o instanceof THREE.Mesh){meshes.set(o.name,o);materials.add(o.material);}
    });
    fieldMaterials(ctx,low,materials);
    kits.set(ctx.scene,{low,meshes,groups:new Map()});
  } catch(e) {
    console.warn('大阪の近景を読み込めないため標準の景観を使用',e);
  }
}

export function northPart(scene:THREE.Scene,name:Module,m:THREE.Matrix4,parent:THREE.Object3D=scene){
  const kit=kits.get(scene);
  if(!kit?.meshes.has('Shell_'+name))return false;
  const size=name==='Balcony'?125:240;
  const key=[parent.id,name,Math.floor(m.elements[12]/size),Math.floor(m.elements[14]/size)].join('/');
  let g=kit.groups.get(key);
  if(!g)kit.groups.set(key,g={name,matrices:[],parent});
  g.matrices.push(m.clone());
  return true;
}

export function finishNorth(ctx:GameContext){
  const kit=kits.get(ctx.scene);
  if(!kit)return;
  const chunks:{o:THREE.InstancedMesh;center:THREE.Vector3;limit:number}[]=[];
  for(const {name,matrices,parent} of kit.groups.values()){
    for(const detail of [false,true]){
      const part=kit.meshes.get((detail?'Detail_':'Shell_')+name);
      if(!part)continue;
      const o=new THREE.InstancedMesh(part.geometry,part.material,matrices.length);
      o.name='North_'+part.name;
      matrices.forEach((m,i)=>o.setMatrixAt(i,m));
      o.computeBoundingSphere();o.receiveShadow=!kit.low;o.castShadow=!kit.low&&!detail;
      // The passenger walk map reads ordinary meshes, not instance matrices.
      // Keep its previous furniture footprints separate from the rendered kit.
      if(parent!==ctx.scene)o.userData.boardingReference=true;
      parent.add(o);o.updateWorldMatrix(true,false);
      const {center,radius}=o.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
      chunks.push({o,center,limit:radius+(detail?112:name==='Bridge'?800:name==='Balcony'?280:185)});
    }
  }
  ctx.events.on('frame',()=>{
    for(const {o,center,limit} of chunks)o.visible=ctx.camera.position.distanceTo(center)<limit+(o.visible?14:0);
  });
  kits.delete(ctx.scene);
}
