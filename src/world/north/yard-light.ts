import type { Material, Scene } from 'three';
import type { GameContext } from '../../core/context';

// The exposed fan reflects some low sky light even when the sun is
// behind the city towers. Share a single factor between the aggregate,
// fasteners and timber. Let it disappear again with the last daylight.
const levels=new WeakMap<Scene,{value:number}>();
export function yardLight(ctx:GameContext) {
  const cached=levels.get(ctx.scene);
  if(cached)return cached;
  const light={value:0};
  levels.set(ctx.scene,light);
  ctx.events.on('frame',()=>{
    const n=ctx.light.night;
    light.value=.008+(.056+1.11*n)*(1-n);
  });
  return light;
}

// Only for materials dedicated to Namba. The long route-wide track bed
// applies the same light in stone.ts with a mask in track coordinates.
export function yardFinish(ctx:GameContext,material:Material){
  const light=yardLight(ctx);
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|yard-objects';
  material.onBeforeCompile=(s,renderer)=>{
    before.call(material,s,renderer);
    s.uniforms.yardLight=light;
    s.fragmentShader='uniform float yardLight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight += diffuseColor.rgb*vec3(1.,.896,.812)*yardLight;
      #include <opaque_fragment>
    `);
  };
}
