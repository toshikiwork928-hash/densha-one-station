import { minatoFrame, senshuParcel } from './minato-spans';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameContext } from '../../core/context';
import type { PreparedModel } from '../assets';
import { stationShadowMaterial } from '../station-finish';
import { readFieldGlb } from './hamadera';

const models=new WeakMap<GameContext,{s:number; frame:ReturnType<typeof minatoFrame>; trees:PreparedModel[]}>();

export async function loadGardenTrees(ctx:GameContext,low:boolean) {
  const st=ctx.route.coastalLandmarks?.find(o=>o.label==='石津川橋梁' && o.length===90);
  if(!st)return;
  try {
    const root=await readFieldGlb(low?new URL('./garden-trees-lite.glb.gz',import.meta.url)
                                   :new URL('./garden-trees.glb.gz',import.meta.url));
    const trees=[0,1].map(i=>{
      const mesh=root.getObjectByName('Shell_Tree'+i) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      const tips=root.getObjectByName('Detail_Tree'+i) as THREE.Mesh|undefined;
      const parts=[mesh,...(tips?[tips]:[])].map(m=>{
        const g=m.geometry;
        g.translate(-6*i,0,0);
        // Geometry slots in one BatchedMesh need identical index/attribute types.
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index!.array),1));
        return g;
      });
      const geo=parts.length===1?parts[0]:mergeGeometries(parts);
      geo.computeBoundingBox();
      const b=geo.boundingBox!;
      // The trunk, not the mean of the asymmetric canopy, is the original anchor.
      const size=new THREE.Vector3(2*Math.max(-b.min.x,b.max.x),b.max.y,2*Math.max(-b.min.z,b.max.z));
      const map=mesh.material.map as THREE.Texture;
      map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
      return {flat:null,textured:[{key:'hamadera-grove',map,geo,lod:tips?parts[0]:undefined}],size};
    });
    models.set(ctx,{s:st.s,frame:minatoFrame(ctx.route),trees});
  } catch(e) {console.warn('石津川の植栽は従来形状を使用します',e);}
}

// Called only after the normal water, crossing, road and railway reservations.
// Neither coordinates, random stream nor the permitted canopy radius can expand.
export function gardenTree(ctx:GameContext,s:number,lat:number,old:PreparedModel,k:number) {
  const area=models.get(ctx);
  if(!area || Math.abs(lat)>98 || k*old.size.y<2.4)return;
  const q=area.frame?.physical(s)??0;
  if(!senshuParcel(q) && q!==10600 && Math.abs(area.s-s)>425 && !ctx.route.stations.some(st=>
    (st.name==='石津川'||st.name==='諏訪ノ森') && s>=st.platform.from && s<=st.platform.to))return;
  const model=area.trees[Math.abs(Math.floor(13*s+lat*7))%2];
  return {model,k:k*Math.min(old.size.y/model.size.y,
    Math.hypot(old.size.x,old.size.z)/Math.hypot(model.size.x,model.size.z))};
}

// Reuse the platform kit's soft occlusion texture. The selected ground points
// are on level urban parcels with land covers at 4–6.5 cm above grade.
export function groveContacts(ctx:GameContext,poses:THREE.Matrix4[]) {
  if(!poses.length)return;
  const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),stationShadowMaterial(),poses.length);
  poses.forEach((p,i)=>m.setMatrixAt(i,p));
  m.name='garden-root-contact';
  m.userData.noShadow=true;
  ctx.scene.add(m);
}
