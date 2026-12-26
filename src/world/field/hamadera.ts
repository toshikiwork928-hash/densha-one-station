// FY2021 の航空写真から復元した試験区間。運行距離・遮断機の判定は触らない。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GameContext } from '../../core/context';
import { hamaderaFrame } from './placement';

export async function loadHamadera(ctx:GameContext, low:boolean) {
  if (ctx.route.id!=='shiokaze' && ctx.route.id!=='shiokaze-up') return;
  const mark = ctx.route.coastalLandmarks?.find(o => o.kind==='tram-overpass');
  if (!mark) return;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    const asset=low ? new URL('./hamadera-lite.glb.gz',import.meta.url)
                    : new URL('./hamadera.glb.gz',import.meta.url);
    const response=await fetch(asset,{signal:controller.signal});
    if(!response.ok) throw Error('GLB '+response.status);
    const blob=await response.blob();
    const magic=new Uint8Array(await blob.slice(0,2).arrayBuffer());
    // Some servers transparently decode gzip. Never decompress those bytes twice.
    const bytes=magic[0]===31 && magic[1]===139
      ? await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : await blob.arrayBuffer();
    const {scene:root}=await new GLTFLoader().parseAsync(bytes,'');
    const sign = ctx.route.id==='shiokaze-up' ? -1 : 1;
    const t = ctx.track.trackAt(mark.s);
    root.name = 'Hamadera_2021';
    root.position.copy(ctx.track.at(mark.s,2,0));
    root.rotation.y = -t.phi + (sign<0 ? Math.PI : 0);
    root.updateMatrixWorld(true);
    const chunks:{o:THREE.Mesh; p:THREE.Vector3; r:number; fine:boolean}[]=[];
    const materials = new Set<THREE.MeshStandardMaterial>();
    root.traverse(o=>{
      if (!(o instanceof THREE.Mesh)) return;
      const m:THREE.MeshStandardMaterial=o.material;
      materials.add(m);
      const fine=o.name.startsWith('Detail_');
      o.geometry.computeBoundingSphere();
      const {center,radius}=o.geometry.boundingSphere;
      chunks.push({o,p:center.clone().applyMatrix4(o.matrixWorld),r:radius,fine});
      o.receiveShadow=!low;
      o.castShadow=!low && !fine && o.name!=='Shell_Streets';
    });
    const night={value:0};
    for(const m of materials) {
      if(m.map) m.map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
      if(low) m.normalMap=null;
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
      for (const {o,p,r,fine} of chunks) {
        const d=ctx.camera.position.distanceTo(p)-r;
        const limit=fine?112:800;
        o.visible=d<limit+(o.visible?14:0);
      }
    });
    ctx.scene.add(root);
    hamaderaFrame.set(ctx.route,{s:mark.s,sign});
  } catch(e) {
    console.warn('浜寺の近景を読み込めないため、標準の景観に戻します',e);
  } finally {
    clearTimeout(timeout);
  }
}
