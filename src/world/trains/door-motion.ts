import * as THREE from 'three';
import type { TrainCar } from '../train-models';
import type { PassengerDoor } from './common';

const MAPS = ['map_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment', 'emissivemap_fragment'] as const;
type SideMaterial = THREE.MeshStandardMaterial;
type MotionMaterial = { material: SideMaterial; openness: { value: number } };

/** 側面の実際の扉絵から、動いている葉の部位だけをサンプルする。
 * 乗客扉の矩形外は従来の開状態の外板、窓や帯は葉自身のテクスチャに随伴。
 */
function motionMaterial(closed: SideMaterial, opened: SideMaterial): MotionMaterial | undefined {
  const doors = (opened.userData.passengerDoors as readonly PassengerDoor[] | undefined)?.filter(d => d.motion);
  if (!doors?.length || !closed.map || !closed.roughnessMap || !closed.emissiveMap) return;
  const material = opened.clone(), openness = { value: 0 };
  material.userData.doorsOpen = false;
  material.onBeforeCompile = shader => {
    shader.uniforms.doorOpenAmount = openness;
    shader.uniforms.closedDoorMap = { value: closed.map };
    shader.uniforms.closedDoorRM = { value: closed.roughnessMap };
    shader.uniforms.closedDoorEmission = { value: closed.emissiveMap };
    shader.uniforms.doorExtents = { value: doors.map(d=>new THREE.Vector4(...d.motion!.bounds)) };
    shader.uniforms.doorStyles = { value: doors.map(d=>d.motion!.style) };
    shader.fragmentShader = `
uniform float doorOpenAmount;
uniform sampler2D closedDoorMap, closedDoorRM, closedDoorEmission;
uniform vec4 doorExtents[${doors.length}];
uniform float doorStyles[${doors.length}];
vec3 getDoorLeaf(vec2 uv) {
  for (int i = 0; i < ${doors.length}; i++) {
    vec4 ext = doorExtents[i];
    if (uv.x < ext.x || uv.x > ext.y || uv.y < ext.z || uv.y > ext.w) continue;
    float w = ext.y - ext.x;
    float u = (uv.x - ext.x) / w;
    float style = doorStyles[i];
    float src = u;
    float foldLighting = 1.0;
    if (style < 0.5) {
      // 観音引戸：中央側のゴムが左右それぞれの戸袋へ移る。
      float halfTravel = doorOpenAmount * 0.5;
      if (u <= 0.5 - halfTravel) src = u + halfTravel;
      else if (u >= 0.5 + halfTravel) src = u - halfTravel;
      else return vec3(uv.x,0.0,1.0);
    } else if (style < 2.5) {
      src = style < 1.5 ? u - doorOpenAmount : u + doorOpenAmount;
      if (src < 0.0 || src > 1.0) return vec3(uv.x,0.0,1.0);
    } else if (style < 3.5) {
      // 折戸：戸袋側の支点を固定し、2枚の投影幅を縮めて畳む。
      float projected = cos(doorOpenAmount * 1.5707963);
      float start = 1.0 - projected;
      if (u < start || projected < 0.0001) return vec3(uv.x,0.0,1.0);
      src = (u - start) / projected;
      foldLighting = mix(1.0, src < 0.5 ? 0.83 : 0.95, doorOpenAmount);
    } else {
      // プラグ戸：枠の外へ出る短い動作と、車体側面への移動を分ける。
      float slide = smoothstep(0.105, 1.0, doorOpenAmount);
      src = u - slide;
      if (src < 0.0 || src > 1.0) return vec3(uv.x,0.0,1.0);
      foldLighting = mix(1.0,0.88,smoothstep(0.0,0.105,doorOpenAmount));
    }
    // 端の隣の固定塗装にサンプルがはみ出さないようにする。
    return vec3(ext.x + w * clamp(src,0.001,0.999),1.0,foldLighting);
  }
  return vec3(uv.x,0.0,1.0);
}
` + shader.fragmentShader;
    const tex = (name: string, uv: string, from: string) =>
      `(doorLeaf.y > 0.5 ? texture2D(${from}, vec2(doorLeaf.x,${uv}.y)) : texture2D(${name},${uv}))`;
    for (const chunk of MAPS) {
      let code = THREE.ShaderChunk[chunk];
      if (chunk === 'map_fragment') {
        code = code.replace('texture2D( map, vMapUv )', tex('map','vMapUv','closedDoorMap'));
        code = 'vec3 doorLeaf = getDoorLeaf(vMapUv);\n' + code + '\ndiffuseColor.rgb *= doorLeaf.z;\n';
      } else if (chunk === 'roughnessmap_fragment') code = code.replace('texture2D( roughnessMap, vRoughnessMapUv )', tex('roughnessMap','vRoughnessMapUv','closedDoorRM'));
      else if (chunk === 'metalnessmap_fragment') code = code.replace('texture2D( metalnessMap, vMetalnessMapUv )', tex('metalnessMap','vMetalnessMapUv','closedDoorRM'));
      else code = code.replace('texture2D( emissiveMap, vEmissiveMapUv )', tex('emissiveMap','vEmissiveMapUv','closedDoorEmission'));
      shader.fragmentShader = shader.fragmentShader.replace(`#include <${chunk}>`, code);
    }
  };
  material.customProgramCacheKey = () => `passenger-doors-v1:${doors.length}`;
  return {material,openness};
}

export function animatePassengerDoors(shell: THREE.Mesh<THREE.BufferGeometry,SideMaterial[]>, closed: SideMaterial,
  getOpen: () => SideMaterial, flipped: boolean, notify?: (mat: THREE.Material) => void): TrainCar['setDoors'] {
  let opened: SideMaterial | undefined, motion: MotionMaterial | undefined;
  let last = -1, lastMask = -1;
  return (open, side, openness = open ? 1 : 0) => {
    const amount = Math.max(0, Math.min(1, openness));
    const l = amount > 0 && side !== 'R', r = amount > 0 && side !== 'L';
    const mask = Number(l) + 2 * Number(r);
    if (last === amount && mask === lastMask) return;
    last = amount; lastMask = mask;
    let active = closed;
    if (mask) {
      opened ??= getOpen();
      if (amount === 1) active = opened;
      else {
        if (!motion) {
          motion = motionMaterial(closed,opened);
          if (motion) notify?.(motion.material);
        }
        if (motion) {
          motion.openness.value = amount;
          // 夜間にも静止時と同じ照明・反射。動く葉は乗降の対象にしない。
          motion.material.emissiveIntensity = opened.emissiveIntensity;
          motion.material.envMapIntensity = opened.envMapIntensity;
          active = motion.material;
        }
        // Without a usable animation sheet the closed material stays in place
        // until fully open. Never expose a boardable sill halfway through travel.
      }
    }
    shell.material = flipped ? [l ? active : closed, r ? active : closed] : [r ? active : closed, l ? active : closed];
  };
}
