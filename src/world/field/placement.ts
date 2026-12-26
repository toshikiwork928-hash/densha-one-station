import stations from './stations.json';
import approach from './approach.json';
import type { GameContext } from '../../core/context';
import type { Route } from '../../route/types';
import type { Material } from 'three';

// Register only after parsing the local asset. No exclusions on a failed load.
export const hamaderaFrame = new WeakMap<Route, { s:number; sign:number }>();

// Concatenated routes carry their source direction on each landmark.
// The route name alone can point the wrong way on the airport through service.
export function fieldAnchor(route:Route) {
  const mark=route.coastalLandmarks?.find(o=>o.kind==='tram-overpass');
  if(!mark)return;
  const sign=(mark.reversed ?? route.id.endsWith('-up')) ? -1 : 1;
  const atGate=route.crossings?.some(c=>c.id.endsWith('hamadera-road') &&
    Math.abs((c.s-mark.s)*sign-157)<.05);
  if(atGate)return {s:mark.s,sign};
}

// Beyond the bridge precinct only replace overlapping footprints.
// Preserve the street network and the station approach.
export function fieldLot(ctx:GameContext,s:number,lat:number,len:number,w:number) {
  const f=hamaderaFrame.get(ctx.route);
  if(!f)return false;
  if(fieldContains(ctx,s,lat,Math.min(10,Math.max(len,w)*.5)))return true;
  const u=(s-f.s)*f.sign,x=(lat-2)*f.sign;
  if(u+len/2< -345 || u-len/2>710 || Math.abs(x)-w/2>56)return false;
  // Keep the approaches clear of generated infill even where the ground
  // plan was vacant. Retain engineered station objects, roads and signals.
  if(u+len/2>346 && u-len/2<581 && x+w/2>5 && x-w/2<16)return true;
  if(u+len/2> -375 && u-len/2< -128 && Math.abs(x)-w/2<(u< -218?14:9))return true;
  if(stations.some(([v,y,d,b])=>Math.abs(v-u)<(d+len)*.5+1 && Math.abs(y-x)<(w+b)*.5+2.3))return true;
  if(u+len/2<222 || u-len/2>320)return false;
  return approach.some(([v,y,d,b])=>Math.abs(v-u)<(d+len)*.5+.5 && Math.abs(y-x)<(w+b)*.5+1.8);
}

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
  const river=ctx.route.coastalLandmarks?.find(m=>m.label==='大和川橋梁');
  if(!f&&!river)return;
  const rev=river?.reversed??ctx.route.id.endsWith('-up');
  const s=f?f.s:river!.s+(rev?46.95:-46.95);
  const p=ctx.track.at(s,f?2:rev?4:0,0);
  const a=ctx.track.trackAt(s).phi+(f?Math.PI/4:0);
  const frame={value:[p.x,p.z,Math.cos(a),Math.sin(a)]};
  for(const m of mats){
    const previous=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+(f?'|hamadera':'|yamato');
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
          outgoingLight *= ${f?'1.-.37*(1.-smoothstep(2.8,6.8,abs(skew.x)))*(1.-smoothstep(14.,18.,abs(skew.y)))':
            '1.-.55*(1.-smoothstep(8.,14.,abs(skew.y+.537*skew.x)))*(1.-smoothstep(14.,18.,abs(skew.x)))'};
          #include <opaque_fragment>
        `);
    };
  }
}
