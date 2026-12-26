import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GameContext } from '../../core/context';

type Part='Seat'|'Sand'|'Apricot'|'Joint'|'Red'|'Blue';
const regions=new WeakMap<GameContext,Map<string,THREE.Mesh>>();
const stations=new Set('泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園 孝子 和歌山大学前 紀ノ川 和歌山市 和歌山港 りんくうタウン 関西空港'.split(' '));

// Same GLB transport, atlas and shell/detail cutoffs as Hamadera.
// Prototype positions are relative to the platform (or the bridge node).
export async function loadSouth(ctx:GameContext,low:boolean) {
  if(ctx.route.stations.filter(st=>stations.has(st.name)).length<2)return;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const asset=low ? new URL('./south-lite.glb.gz',import.meta.url)
                    : new URL('./south.glb.gz',import.meta.url);
    const response=await fetch(asset,{signal:controller.signal});
    if(!response.ok) throw Error('GLB '+response.status);
    const blob=await response.blob();
    const magic=new Uint8Array(await blob.slice(0,2).arrayBuffer());
    // Some servers transparently decode gzip. Never decompress those bytes twice.
    const bytes=magic[0]===31 && magic[1]===139
      ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : await blob.arrayBuffer();
    const {scene:root}=await new GLTFLoader().parseAsync(bytes,'');

    const parts=new Map<string,THREE.Mesh>();
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      parts.set(o.name,o);
      const m=o.material as THREE.MeshStandardMaterial;
      if(m.map)m.map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
      if(low)m.normalMap=null;
    });
    for(const id of ['Seat','Sand','Apricot','Joint','Red','Blue'])
      if(!parts.has('Shell_'+id))throw Error(id);
    const materials=new Set([...parts.values()].map(o=>o.material as THREE.MeshStandardMaterial));
    ctx.events.on('frame',()=>{
      for(const m of materials)m.roughness=ctx.envState.weather==='rain'?.58:.79;
    });
    regions.set(ctx,parts);
  } catch(e) {
    console.warn('南部の駅設備・橋梁は標準形状を使用します',e);
  } finally {clearTimeout(timeout)}
}

export function southFixtures(ctx:GameContext,parent:THREE.Object3D,station?:string) {
  const parts=!station||stations.has(station)?regions.get(ctx):undefined;
  const poses=new Map<Part,THREE.Matrix4[]>();
  function place(id:Part,x:number,y:number,z:number,angle:number){
    if(!parts)return false;
    if(!poses.has(id))poses.set(id,[]);
    poses.get(id)!.push(new THREE.Matrix4().makeRotationY(angle).setPosition(x,y,z));
    return true;
  }
  function build(){
    if(!parts)return;
    for(const [id,group] of poses)for(const fine of [false,true]){
      const prototype=parts.get((fine?'Detail_':'Shell_')+id);
      if(!prototype)continue;
      const o=new THREE.InstancedMesh(prototype.geometry,prototype.material,group.length);
      o.name='South_'+prototype.name;
      group.forEach((m,i)=>o.setMatrixAt(i,m));
      o.receiveShadow=parts.has('Detail_Seat');
      o.castShadow=o.receiveShadow&&!fine;
      parent.add(o);
      o.computeBoundingSphere();
      o.updateWorldMatrix(true,false);
      const {center,radius}=o.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
      ctx.events.on('frame',()=>{
        o.visible=ctx.camera.position.distanceTo(center)-radius<(fine?112:800)+(o.visible?14:0);
      });
    }
  }
  return {place,build};
}
