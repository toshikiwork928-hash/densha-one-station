// 空港連絡橋の素材試作。既存の海面・インスタンス・照明だけを使い、形状と運転系は変更しない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { loadSettings, mobileDisplay } from '../env/settings';

type Appearance = 'water'|'steel'|'slab'|'concrete';
const vary = 'varying vec3 vAirportWorld; varying vec3 vAirportNormal; varying vec3 vAirportBox;';
const vert = `
  #include <project_vertex>
  vec4 aw = vec4(transformed,1.0);
  #ifdef USE_INSTANCING
    aw = instanceMatrix * aw;
  #endif
  vAirportWorld = (modelMatrix * aw).xyz;
  vAirportNormal = inverseTransformDirection(normalize(transformedNormal),viewMatrix);
  vAirportBox = position;
`;
// 風向へ寄せた、周期が揃わない波群。格子2本の交差で水面を作らない。
const noise = `
  float windHash(vec2 p) {
    p=fract(p*vec2(.1031,.11369));
    p+=dot(p,p.yx+19.19);
    return fract((p.x+p.y)*p.x);
  }
  float windValue(vec2 q){
    vec2 i=floor(q), u=fract(q);
    u=u*u*(3.0-2.0*u);
    return mix(mix(windHash(i),windHash(i+vec2(1,0)),u.x),
      mix(windHash(i+vec2(0,1)),windHash(i+vec2(1,1)),u.x),u.y);
  }
`;
const water = (simple: boolean) => `
  vec2 worldXZ = vAirportWorld.xz;
  float seaRange = length(vViewPosition), t=uAirportPhase;
  // 緩い風波を同方向に束ね、法線相当の細部だけをずらす。湾の水位・頂点は不変。
  float downwind = dot(worldXZ,vec2(.835,.55));
  float acrosswind = dot(worldXZ,vec2(-.55,.835));
  float weatherPatch = windValue(vec2(downwind*.031+t*.020,acrosswind*.052-t*.013))-.5;
  float warp = 4.6*weatherPatch + .78*sin(acrosswind*.088 + .45*sin(downwind*.047-t*.09));
  float pha = .489*downwind + .043*acrosswind + warp - t*.69;
  float phb = .31*downwind - .061*acrosswind + 1.4*warp - t*.51;
  float aa = 1.0 - smoothstep(.54,1.82,max(fwidth(pha),fwidth(phb)));
  float distanceApprox = 1.0-smoothstep(95.0,710.0,seaRange);
  float wave = (.64*sin(pha)+.36*sin(phb)) * aa;
  ${simple?'float fine = .14*sin(pha*2.13 + phb*.31);':`float tiny=.142*sin(2.08*downwind + .19*acrosswind + 2.0*warp - t*1.52);
    float fine = tiny*(1.0-smoothstep(.45,2.3,fwidth(pha*4.25))) + .08*sin(pha*1.57+phb*.54);`}
  float rip = (wave+fine*distanceApprox)*(.42+weatherPatch*.38)*distanceApprox;
  float grazing = 1.0 - abs(normalize(cameraPosition-vAirportWorld).y);
  float farHaze = smoothstep(210.0,1800.0,seaRange);
  float glint = smoothstep(.095,.36,rip+.055*weatherPatch) * (.048+.077*grazing)*uAirportDay;
  // 反射色は既存の半球光と霧色を参照。夕景を昼の青で上書きしない。
  vec3 reflectSky = mix(uAirportSky*.44,uAirportHorizon*.58,farHaze);
  vec3 shaded = outgoingLight*(1.0 + .20*rip*uAirportDay + .095*weatherPatch*(1.0-farHaze));
  outgoingLight = mix(shaded,reflectSky,clamp(.03 + .13*farHaze*grazing + glint,0.0,.36));
`;
const bridge = (appearance: Exclude<Appearance,'water'>) => `
  vec3 q = vAirportWorld;
  float rangeA = length(vViewPosition);
  float nearA = 1.0-smoothstep(70.0,600.0,rangeA);
  float joint = smoothstep(.433,.50,abs(vAirportBox.z));
  float edges = smoothstep(.35,.5,abs(vAirportBox.x));
  float under = smoothstep(.2,.75,-vAirportNormal.y);
  float lengthStreak = sin(dot(q,vec3(.67,1.08,.48))) * sin(dot(q,vec3(1.33,.11,-.65)));
  float broad = sin(dot(q, vec3(.19,.43,-.17)));
  ${appearance==='concrete'? `
    float wetEdge = 1.0-smoothstep(.18,.92,abs(q.y+.28));
    float formwork = (1.0-smoothstep(.02,.09,abs(fract(q.y*.62)-.5)))*.085;
    outgoingLight = outgoingLight * (1.0-nearA*(.14*wetEdge+.08*joint+.08*edges+formwork)
      + nearA*(.052*lengthStreak+.04*broad));
  ` : `
    // 明るくした桁下には、既存の継ぎ目を静的に落とす。全体の影・光源は増やさない。
    outgoingLight *= 1.0-nearA*(.18*joint+.105*edges+.06*under)+nearA*(.037*lengthStreak+.035*broad);
    vec3 bounce = vec3(.025,.039,.042) * ${appearance==='slab'? '1.9':'1.2'} * under;
    outgoingLight += bounce * uAirportDay * (.8+.20*broad) * (1.0-nearA*(.52*joint+.25*edges));
  `}
`;

export function attachAirportMaterialTrial(ctx: GameContext): void {
  if(!ctx.route.airportBridge || typeof location==='undefined' || new URLSearchParams(location.search).get('airport-surface-trial')==='0')return;
  const simple=mobileDisplay()||loadSettings().quality==='low', phase={value:0}, daylight={value:1};
  const sky={value:ctx.env.hemi.color}, horizon={value:ctx.env.fog.color};
  const stats:Record<Appearance,number>={water:0,steel:0,slab:0,concrete:0};
  const seen=new Set<THREE.Material>();
  function tweak(mat:THREE.Material, kind:Appearance){
    if(seen.has(mat))return;
    seen.add(mat); stats[kind]++;
    const prev=mat.onBeforeCompile, previousKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=> `${previousKey}:airport-surface-wind:${kind}:${simple}`;
    mat.onBeforeCompile=(shader,renderer)=>{
      prev.call(mat,shader,renderer);
      Object.assign(shader.uniforms,{uAirportPhase:phase,uAirportDay:daylight,uAirportSky:sky,uAirportHorizon:horizon});
      shader.vertexShader=vary+'\n'+shader.vertexShader.replace('#include <project_vertex>',vert);
      shader.fragmentShader=vary+'\nuniform float uAirportPhase; uniform float uAirportDay; uniform vec3 uAirportSky; uniform vec3 uAirportHorizon;\n'+(kind==='water'?noise+'\n':'')+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        (kind==='water'?water(simple):bridge(kind))+'\n#include <opaque_fragment>\n');
    };
    mat.needsUpdate=true;
  }
  ctx.scene.traverse(o=>{
    if(!(o instanceof THREE.Mesh)||Array.isArray(o.material))return;
    if((o.name==='airport-sea'||o.name==='airport-island-sea') && o.material instanceof THREE.MeshPhongMaterial){
      tweak(o.material,'water'); return;
    }
    if(o.name==='airport-island-seawall' && o.material instanceof THREE.MeshLambertMaterial){
      tweak(o.material,'concrete'); return;
    }
    if(o.name!=='airport-link-bridge' && o.name!=='airport-road-piers')return;
    if(!(o instanceof THREE.InstancedMesh)||!(o.material instanceof THREE.MeshLambertMaterial))return;
    const color=o.material.color.getHex();
    // 白線・交通・鉄道材・信号灯は対象外。
    if(color===0x85a5a6)tweak(o.material,'steel');
    if(color===0x727f82)tweak(o.material,'slab');
    if(color===0xabaea7||color===0xbcc3be)tweak(o.material,'concrete');
  });
  if(!seen.size)return;
  // 低設定端末もテクスチャ転送なし。単一の時刻/昼夜値を共有、複数パス不要。
  ctx.events.on('frame',({dt})=>{
    phase.value=(phase.value+dt) % 4096;
    daylight.value=Math.max(.12,1-.84*ctx.light.night) * (ctx.envState.weather==='clear'?1:.77);
  });
  if(import.meta.env.DEV) (window as any).__airportMaterialTrial=stats;
}
