import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { mountField, readFieldGlb } from './hamadera';

// The reference frame and the route eligibility checks belong to the bridge.
// Reuse its world matrix even on reversed or connecting services.
export async function loadIshizuShore(ctx:GameContext,low:boolean) {
  if(!ctx.route.coastalLandmarks?.some(o=>o.label==='石津川橋梁'&&o.length===90))return;
  try {
    return await readFieldGlb(low?new URL('./ishizu-shore-lite.glb.gz',import.meta.url)
                                 :new URL('./ishizu-shore.glb.gz',import.meta.url));
  }catch(e){console.warn('石津川は従来の河岸を使用します',e);}
}

export function installIshizuShore(ctx:GameContext,low:boolean,root?:THREE.Group) {
  const bridge=ctx.scene.getObjectByName('Ishizugawa_2021');
  if(!bridge || !root?.getObjectByName('Shell_South') || !root.getObjectByName('Shell_North'))return;
  root.name='IshizuShore_2021';
  root.position.copy(bridge.position);
  root.quaternion.copy(bridge.quaternion);
  root.updateMatrixWorld(true);
  mountField(ctx,root,low,false);
  root.traverse(o=>{if(o instanceof THREE.Mesh)o.material.metalness=0;});
  // Keep the terrain's water mask. No second sheet, new reflection camera or
  // duplicated sun shadow. Evaluate the ripples in bridge-local metres.
  estuaryWater(ctx,root);
}

export function estuaryWater(ctx:GameContext,root:THREE.Object3D,reach?:number,pond?:THREE.MeshPhongMaterial){
  const inv=root.matrixWorld.clone().invert();
  const phase={value:0}, strength={value:0};
  let mat=pond;
  if(!pond)ctx.scene.traverse(o=>{
    if(o.name!=='river'||!(o instanceof THREE.Mesh)||!(o.material instanceof THREE.MeshPhongMaterial))return;
    const g=o.geometry as THREE.BufferGeometry;
    g.computeBoundingBox();
    if(!g.boundingBox || g.boundingBox.distanceToPoint(root.position)>125)return;
    mat??=o.material.clone();
    o.material=mat;
  });
  if(!mat)return;
  ctx.events.on('frame',({time})=>{
    phase.value=time;
    strength.value=ctx.envState.weather==='rain'?.21:.115;
  });
  const water=mat as THREE.MeshPhongMaterial;
  // Tileable, mipmapped waves. Sample in world metres to avoid moving detail
  // with the camera. Independent of the route random stream.
  const bytes=new Uint8Array(128*128);
  let seed=7307;
  for(let i=0;i<bytes.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0; bytes[i]=seed>>>24;
  }
  const noise=new THREE.DataTexture(bytes,128,128,THREE.RedFormat);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.magFilter=THREE.LinearFilter;
  noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;
  noise.needsUpdate=true;
  water.addEventListener('dispose',()=>noise.dispose());
  water.name='Ishizu-Estuary';
  water.customProgramCacheKey=()=> 'ishizu-estuary-1';
  if(reach){
    water.name='Senshu-Estuary';
    water.customProgramCacheKey=()=> pond?'tannowa-pond-1':'senshu-estuary-1';
  }
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{riverLength:{value:reach??45},riverNoise:{value:noise},riverFrame:{value:inv},riverTime:phase,wind:strength});
    shader.vertexShader='uniform mat4 riverFrame; varying vec3 estuary;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        estuary=(riverFrame*modelMatrix*vec4(position,1.)).xyz;`);
    shader.fragmentShader='uniform sampler2D riverNoise; uniform float riverTime,wind,riverLength; varying vec3 estuary;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec2 st=estuary.xz;
        float coverage=1.-smoothstep(70.,119.,length(st));
        vec2 drift=vec2(.18,-.08)*riverTime;
        float chop=texture2D(riverNoise,(st+drift)*vec2(.007,.024)).r-.5;
        vec2 slant=mat2(.87,.49,-.49,.87)*(st-drift*.7);
        float wave=texture2D(riverNoise,slant*vec2(.012,.067)+chop*.003).r-.5;
        float grain=texture2D(riverNoise,(st+drift*.4)*vec2(.044,.18)).r-.5;
        float glint=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.);
        float shade=1.-.43*(1.-smoothstep(6.,11.,abs(st.x+3.6)))*(1.-smoothstep(40.,49.,abs(st.y)));
        vec3 tint=vec3(.8,.76,.55)+vec3(.34,.41,.59)*glint;
        outgoingLight*=mix(vec3(1.),tint*shade*(1.+wind*(chop*1.35+wave*2.45+grain*1.9)),coverage);
        #include <opaque_fragment>`);
    if(reach)shader.fragmentShader=shader.fragmentShader
      .replace('abs(st.x+3.6)','abs(st.x)').replace('40.,49.','riverLength-4.,riverLength+4.')
      .replace('tint*shade*','tint*vec3(.74,1.04,.94)*shade*')
      .replace('wind*(chop','wind*1.65*(chop');
    // This water does not pass beneath a railway bridge.
    if(pond)shader.fragmentShader=shader.fragmentShader.replace('*shade*','*');
  };
}
