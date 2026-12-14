// 空や信号に掛かる霧は変更しない。市街地だけを、距離に応じてその時刻の地平線の色へ寄せる。
import * as THREE from 'three';
import type { GameContext } from '../core/context';

export function pilotAtmosphere(ctx: GameContext) {
  const haze = { value: 0 };
  const seen = new Set<THREE.Material>();
  ctx.scene.getObjectByName('town')?.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || !['body', 'road', 'lit', 'sign'].includes(obj.name)) return;
    const mat: THREE.Material | THREE.Material[] = obj.material;
    if (Array.isArray(mat) || mat.transparent || seen.has(mat)) return;
    seen.add(mat);
    // イラスト風表示でも、この材質を引き継いで加工する。比較時の再コンパイルは不要。
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '|pilot-town-air-v1';
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer);
      shader.uniforms.pilotHaze = haze;
      shader.fragmentShader = 'uniform float pilotHaze;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          if (pilotHaze > 0.0) {
            float air = smoothstep(80.0, 1050.0, vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, air * pilotHaze);
          }
        #endif
      `);
    };
    mat.needsUpdate = true;
  });

  const { sun, hemi, fog } = ctx.env;
  const bounce = new THREE.Color(0x59677c), ground = new THREE.Color();
  let baseSun = 0, baseHemi = 0, applied = false;
  return {
    // env/index.ts の frame が復元した当フレームの光量を基準にする。雨・霧・夜は強調しない。
    update() {
      const clear = THREE.MathUtils.smoothstep(fog.far, 1350, 2200);
      const strength = clear * (1 - ctx.light.night) * (1 - ctx.light.tunnel);
      haze.value = .56 * strength;
      baseSun = sun.intensity; baseHemi = hemi.intensity;
      ground.copy(hemi.groundColor);
      sun.intensity *= 1 + .12 * strength;
      hemi.intensity *= 1 - .085 * strength;
      hemi.groundColor.lerp(bounce, .37 * strength);
      applied = true;
    },
    restore() {
      haze.value = 0;
      if (!applied) return;
      sun.intensity = baseSun; hemi.intensity = baseHemi;
      hemi.groundColor.copy(ground); applied = false;
    },
  };
}
