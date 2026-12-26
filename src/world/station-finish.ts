import { PLATFORM_TOP, PLATFORM_RISE } from './platform-level';
// 駅設備用。印刷看板・灯具・ガラスの材質には適用しない。
import * as THREE from 'three';

export function stationFinish<T extends THREE.MeshLambertMaterial>(material: T, palette: 'platform' | 'shell' = 'platform'): T {
  material.customProgramCacheKey = () => 'nankai-station-finish-2-' + palette;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vStationPos;\nvarying vec3 vStationNormal;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvStationPos = position;\nvStationNormal = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStationPos;
      varying vec3 vStationNormal;
      float stationNoise(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float stationJoint(float coord, float spacing) {
        float q=coord/spacing;
        float d=abs(fract(q+0.5)-0.5);
        return (1.0-smoothstep(.012,.043+fwidth(q),d)) * (1.0-smoothstep(.08,.25,fwidth(q)));
      }
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = vStationPos;
      vec3 axis = abs(normalize(vStationNormal));
      float horizontal = smoothstep(.55,.88,axis.y);
      float wallU = axis.x > axis.z ? p.z : p.x;
      vec2 uv = mix(vec2(wallU,p.y),p.xz,horizontal);
      float broad = stationNoise(floor(uv*vec2(.48,.61)));
      float fine = stationNoise(floor(uv*68.0)) - .5;
      float fineFade = 1.0 - smoothstep(.010,.041,length(fwidth(uv)));
      float joint = stationJoint(wallU,1.35) * (1.0-horizontal);
      float overhead = horizontal * smoothstep(2.8,3.7,p.y);
      float roofJoint = stationJoint(p.z,1.5) * overhead;
      float lower = (1.0-smoothstep(${(1.13 + PLATFORM_RISE).toFixed(3)},${(1.77 + PLATFORM_RISE).toFixed(3)},p.y)) * smoothstep(${(.90 + PLATFORM_RISE).toFixed(3)},${(1.12 + PLATFORM_RISE).toFixed(3)},p.y);
      float softness = ${palette === 'shell' ? '0.75' : '1.0'};
      // 素材の明暗を弱く焼き込み、モバイルでも影や追加メッシュを増やさない。
      diffuseColor.rgb *= clamp(1.0 + softness*((broad-.5)*.055 + fine*.042*fineFade
        - joint*.045 - roofJoint*.07 - lower*(1.0-horizontal)*.11), .78, 1.08);
    `).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if ( NUM_HEMI_LIGHTS > 0 )
        // A little sky light reflected by the platform into undersides. It
        // follows the scene's time-of-day light and is not an emissive lamp.
        float roofBounce = smoothstep(.55,.92,-normalize(vStationNormal).y)
          * smoothstep(2.65,3.45,vStationPos.y);
        vec3 sky = hemisphereLights[0].skyColor;
        float available = clamp(max(sky.r,max(sky.g,sky.b)),0.0,1.1);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (available * roofBounce * .16);
      #endif
    `);
  };
  return material;
}

export interface StationFoot { x: number; z: number; w: number; d: number }
/** Existing fixtures in contact with the level platform, not new solids. */
export function recordStationFoot(feet: StationFoot[], x: number, y: number, z: number, w: number, h: number, d: number) {
  if (Math.abs(y - h / 2 - PLATFORM_TOP) < .045 && h >= .055 && w >= .065 && d >= .065 && w <= .78 && d <= 1.05)
    feet.push({ x,z,w,d });
}
let shadowMaterial: THREE.MeshBasicMaterial | undefined;
export function stationShadowMaterial() {
  if (shadowMaterial) return shadowMaterial;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16,16,1,16,16,15.7);
  grad.addColorStop(0,'rgba(24,28,26,.47)'); grad.addColorStop(.33,'rgba(27,30,28,.36)');
  grad.addColorStop(.70,'rgba(40,42,38,.14)'); grad.addColorStop(1,'rgba(40,42,38,0)');
  g.fillStyle = grad; g.fillRect(0,0,32,32);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return shadowMaterial = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
export function stationFootMesh(feet: StationFoot[], floors: readonly StationFoot[]) {
  const p:number[]=[], uv:number[]=[], indices:number[]=[];
  for(const f of feet) {
    const rw=f.w/2+.20, rd=f.d/2+.22;
    const x0=f.x-rw,x1=f.x+rw,z0=f.z-rd,z1=f.z+rd;
    // Do not tint tracks, stairs, gaps or platform-edge tactile paving.
    if(!floors.some(s=>x0 >= s.x-s.w/2+.78 && x1 <= s.x+s.w/2-.78
      && z0 >= s.z-s.d/2+.10 && z1 <= s.z+s.d/2-.10))continue;
    const j=p.length/3;
    p.push(x0,PLATFORM_TOP + .007,z0,x0,PLATFORM_TOP + .007,z1,x1,PLATFORM_TOP + .007,z1,x1,PLATFORM_TOP + .007,z0);
    uv.push(0,0,0,1,1,1,1,0); indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  if(!indices.length)return undefined;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(indices);
  const mesh=new THREE.Mesh(geo,stationShadowMaterial());mesh.name='station-fixture-contact';
  mesh.userData.noShadow=true;return mesh;
}
