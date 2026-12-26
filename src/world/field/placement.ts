import type { GameContext } from '../../core/context';
import type { Route } from '../../route/types';
import type { Material } from 'three';

// Register only after parsing the local asset. No exclusions on a failed load.
export const hamaderaFrame = new WeakMap<Route, { s:number; sign:number }>();

export function fieldContains(ctx:GameContext, s:number, lat:number, margin=0) {
  const f=hamaderaFrame.get(ctx.route);
  if(!f)return false;
  const u=(s-f.s)*f.sign, x=(lat-2)*f.sign;
  return u>=-108-margin && u<=222+margin && x>=-33-margin && x<=40+margin;
}

// Short-range diffuse occlusion under the skew bridge, independent of the sun.
// The railway itself stays procedural, including instanced sleepers.
export function shadeTrack(ctx:GameContext, mats:Material[]) {
  const f=hamaderaFrame.get(ctx.route);
  if(!f) return;
  const p=ctx.track.at(f.s,2,0);
  const a=ctx.track.trackAt(f.s).phi+Math.PI/4;
  const frame={value:[p.x,p.z,Math.cos(a),Math.sin(a)]};
  for(const m of mats){
    const previous=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'|hamadera';
    m.onBeforeCompile=(shader,renderer)=>{
      previous.call(m,shader,renderer);
      shader.uniforms.girder=frame;
      shader.vertexShader='varying vec2 skew; uniform vec4 girder;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`
          #include <project_vertex>
          vec4 qGirder=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            qGirder=instanceMatrix*qGirder;
          #endif
          vec2 rel=(modelMatrix*qGirder).xz-girder.xy;
          skew=vec2(dot(rel,girder.zw),dot(rel,vec2(girder.w,-girder.z)));
        `);
      shader.fragmentShader='varying vec2 skew;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          outgoingLight *= 1.-.37*(1.-smoothstep(2.8,6.8,abs(skew.x)))*(1.-smoothstep(14.,18.,abs(skew.y)));
          #include <opaque_fragment>
        `);
    };
  }
}
