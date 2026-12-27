import type { Material, Scene } from 'three';
import { MathUtils, Vector2 } from 'three';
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

// The polished head catches a narrow line of sky at grazing angles.
// Use the plane of each triangle: the strip's averaged vertex normals
// would otherwise brighten the rusted web too. No reflection camera.
export function railSky(ctx:GameContext,material:Material,centre:number){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  const p=ctx.track.at(centre,0,0);
  const axis={value:new Vector2(p.x,p.z)},day={value:0};
  ctx.events.on('frame',()=>{day.value=1-MathUtils.smoothstep(ctx.light.night,.64,.965)});
  material.customProgramCacheKey=()=>key+'|yard-rails';
  material.onBeforeCompile=(s,renderer)=>{
    before.call(material,s,renderer);
    s.uniforms.nambaAxis=axis;
    s.uniforms.nambaDay=day;
    s.vertexShader='uniform vec2 nambaAxis; varying float throat;\n'+s.vertexShader.replace(
      '#include <project_vertex>',`
        #include <project_vertex>
        throat=1.-smoothstep(313.,363.,distance((modelMatrix*vec4(transformed,1.)).xz,nambaAxis));
      `);
    s.fragmentShader='uniform float nambaDay; varying float throat;\n'+s.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec3 planeN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        float upper=smoothstep(.92,.99,abs(dot(planeN,viewMatrix[1].xyz)));
        float edgeOn=1.-abs(dot(planeN,normalize(vViewPosition)));
        float skyLine=throat*nambaDay*upper*edgeOn*edgeOn;
        outgoingLight=mix(outgoingLight,vec3(.576,.627,.674),skyLine*.63);
        #include <opaque_fragment>
      `);
  };
}
