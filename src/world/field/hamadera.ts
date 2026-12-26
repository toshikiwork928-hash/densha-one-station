// FY2021 の航空写真から復元した試験区間。運行距離・遮断機の判定は触らない。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GameContext } from '../../core/context';
import { fieldAnchor, hamaderaFrame } from './placement';

export async function readFieldGlb(asset:URL) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const response=await fetch(asset,{signal:controller.signal});
    if(!response.ok) throw Error('GLB '+response.status);
    const blob=await response.blob();
    const magic=new Uint8Array(await blob.slice(0,2).arrayBuffer());
    // Some servers transparently decode gzip. Never decompress those bytes twice.
    const bytes=magic[0]===31 && magic[1]===139
      ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : await blob.arrayBuffer();
    return (await new GLTFLoader().parseAsync(bytes,'')).scene;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadHamadera(ctx:GameContext, low:boolean) {
  // 通しコースも、区間データから引き継いだ阪堺跨線橋の位置・向きと踏切を照合。
  const mark=fieldAnchor(ctx.route);
  if (!mark) return;
  try {
    const asset=low ? new URL('./hamadera-lite.glb.gz',import.meta.url)
                    : new URL('./hamadera.glb.gz',import.meta.url);
    const root=await readFieldGlb(asset);
    const {sign}=mark;
    const t = ctx.track.trackAt(mark.s);
    root.name = 'Hamadera_2021';
    root.position.copy(ctx.track.at(mark.s,2,0));
    root.rotation.y = -t.phi + (sign<0 ? Math.PI : 0);
    root.updateMatrixWorld(true);
    mountField(ctx,root,low,true);
    hamaderaFrame.set(ctx.route,{s:mark.s,sign});
  } catch(e) {
    console.warn('浜寺の近景を読み込めないため、標準の景観に戻します',e);
  }
}

export function mountField(ctx:GameContext,root:THREE.Group,low:boolean,curtains:boolean) {
  const chunks:{o:THREE.Mesh; p:THREE.Vector3; r:number; fine:boolean}[]=[];
  const materials = new Set<THREE.MeshStandardMaterial>();
  root.traverse(o=>{
    if (!(o instanceof THREE.Mesh)) return;
    const m:THREE.MeshStandardMaterial=o.material;
    materials.add(m);
    const fine=o.name.startsWith('Detail_');
    const volume=o instanceof THREE.InstancedMesh ? o : o.geometry;
    volume.computeBoundingSphere();
    const {center,radius}=volume.boundingSphere!;
    chunks.push({o,p:center.clone().applyMatrix4(o.matrixWorld),r:radius,fine});
    o.receiveShadow=!low;
    o.castShadow=!low && !fine && o.name!=='Shell_Streets';
  });
  fieldMaterials(ctx,low,materials,curtains);
  ctx.events.on('frame',()=>{
    for (const {o,p,r,fine} of chunks) {
      const d=ctx.camera.position.distanceTo(p)-r;
      const limit=fine?112:800;
      o.visible=d<limit+(o.visible?14:0);
    }
  });
  ctx.scene.add(root);
}

export function fieldMaterials(ctx:GameContext,low:boolean,materials:Set<THREE.MeshStandardMaterial>,curtains=true) {
  const night={value:0};
  for(const m of materials) {
    if(m.map) m.map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
    if(low) m.normalMap=null;
    if (!curtains) { m.metalness=.13; continue; }
    m.onBeforeCompile=shader=>{
      shader.uniforms.dusk=night;
      shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        // Atlas cell 7 is curtained glass. Preserve the sash silhouette.
        #ifdef USE_MAP
          if(vMapUv.x>.75 && vMapUv.y>.5 && vMapUv.y<.75)
            totalEmissiveRadiance += vec3(.82,.50,.21)*dusk*smoothstep(.08,.46,diffuseColor.g);
        #endif
      `);
    };
  }
  ctx.events.on('frame',()=>{
    night.value=ctx.light.night;
    for (const m of materials) m.roughness=ctx.envState.weather==='rain'?.58:.79;
  });
}
