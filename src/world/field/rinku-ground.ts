import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import type { Section } from '../viaduct-profile';

// Contact mask only, sampled in the existing Hamadera ground shader. All
// inputs are world coordinates, including the inverted airport course.
const masks=new WeakMap<THREE.Scene,ReturnType<typeof makeMask>>();
const island=new WeakMap<THREE.Scene,ReturnType<typeof makeMask>>();

// Wider coverage on the island, using the same actual deck sections and
// supports as the existing Rinku contact map. No geometry or static sun shadow.
export function islandSoil(ctx:GameContext,mat:THREE.Material,grass=false){
  const bridge=ctx.route.airportBridge;
  const st=ctx.route.stations.find(s=>s.name==='関西空港');
  if(!bridge||!st)return;
  let mask=island.get(ctx.scene);
  if(!mask){
    const q=(st.platform.from+st.platform.to)*.5+(bridge.islandAtStart?1450:-1450);
    const p=ctx.track.at(q,2,0);
    mask=makeMask(p.x,p.z,3);
    island.set(ctx.scene,mask);
  }
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'|kix-soil-'+grass;
  mat.onBeforeCompile=(s,r)=>{
    before.call(mat,s,r);
    Object.assign(s.uniforms,{islandAO:{value:mask.texture},islandOrigin:{value:mask.origin}});
    s.vertexShader='varying vec2 kixXZ;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nkixXZ=(modelMatrix*vec4(transformed,1.)).xz;');
    s.fragmentShader='varying vec2 kixXZ;uniform sampler2D islandAO;uniform vec2 islandOrigin;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 earthUV=(kixXZ-islandOrigin)/1536.;
      vec2 rim=abs(earthUV-.5);
      float islandFade=1.-smoothstep(.417,.49,max(rim.x,rim.y));
      vec2 pier=textureLod(islandAO,earthUV,.4).rg;
      float shade=textureLod(islandAO,earthUV,1.5).r;
      diffuseColor.rgb*=1.-islandFade*(.32*shade+.27*(pier.r-pier.g));
      ${grass?'diffuseColor.rgb*=mix(vec3(1.),vec3(1.13,.89,.82),islandFade);':`
      #ifdef USE_MAP
      float soilMix=smoothstep(-.054,.051,texture2D(map,kixXZ*.023).g-.93);
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.75,.76,.73),vec3(1.15,1.06,.92),soilMix),islandFade);
      #endif`}
    `);
  };
}
function makeMask(x:number,z:number,step=1) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const g=canvas.getContext('2d')!;
  const texture=new THREE.CanvasTexture(canvas);
  texture.flipY=false;
  const origin=new THREE.Vector2(x-256*step,z-256*step);
  g.scale(1/step,1/step);
  g.translate(-origin.x,-origin.y);
  g.fillStyle='#fff';
  return {origin,texture,g,step};
}
export function rinkuMask(ctx:GameContext){
  const station=ctx.route.stations.find(s=>s.name==='りんくうタウン');
  if(!station||!ctx.route.airportBridge)return;
  const s=(station.platform.from+station.platform.to)/2;
  const p=ctx.track.at(s+(ctx.route.airportBridge.islandAtStart?-425:425),2,0);
  const mask=makeMask(p.x,p.z);
  masks.set(ctx.scene,mask);
  return mask;
}
export function shadeRoad(ctx:GameContext,a:Section,b:Section){
  for(const mask of [masks.get(ctx.scene),island.get(ctx.scene)]){
    if(!mask)continue;
    const {g,origin,step}=mask;
    if(Math.abs(a.x-origin.x-256*step)>320*step||Math.abs(a.z-origin.y-256*step)>320*step)continue;
    g.beginPath();
    for(const [p,k] of [[a,1],[a,-1],[b,-1],[b,1]] as const)
      g.lineTo(p.x+k*p.radius*p.nx,p.z+k*p.radius*p.nz);
    g.closePath();g.fill();
  }
}
export function shadeFoot(ctx:GameContext,x:number,z:number){
  for(const mask of [masks.get(ctx.scene),island.get(ctx.scene)]){
    if(!mask)continue;
    const g=mask.g;
    const grad=g.createRadialGradient(x,z,1.3,x,z,4.2);
    grad.addColorStop(0,'#f00');grad.addColorStop(1,'rgba(255,0,0,0)');
    g.save();g.fillStyle=grad;g.fillRect(x-5,z-5,10,10);g.restore();
  }
}
