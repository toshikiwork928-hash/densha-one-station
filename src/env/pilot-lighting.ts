// 泉大津〜堺の新旧比較。元の時刻・天候の補間値は変更せず、次のフレームで元の色へ戻せる。
import * as THREE from 'three';
import { createBuildingShadows } from './pilot-building-shadows';
import { copyLook, createLook, type Look } from './look';

export function createPilotLighting(scene: THREE.Scene) {
  const view = createLook();
  const tint = new THREE.Color();
  const reflection = { value: new THREE.Color(0) };
  // 本線・分岐の共通材質だけに空の映り込みを足す。信号、表示器、車両の材質には触れない。
  // 反射用の別カメラや環境マップは作らず、レールの上向きの面と視線の角度から近似する。
  for (const child of scene.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || mat.name !== 'running-rails') continue;
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + '|pilot-rail-sky-v1';
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer);
      shader.uniforms.railSky = reflection;
      shader.fragmentShader = 'uniform vec3 railSky;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        float crown = smoothstep(0.16, 0.72, dot(normal, viewMatrix[1].xyz));
        float grazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight += railSky * crown * (0.22 + 0.78 * grazing * grazing);
        #include <opaque_fragment>
      `);
    };
    mat.needsUpdate = true;
    break;
  }

  let enabled = false;
  let buildings: ReturnType<typeof createBuildingShadows> | undefined;
  return {
    skyPower: .55,
    setEnabled(value: boolean) {
      enabled = value;
      if (!value) { buildings?.hide(); reflection.value.setHex(0); this.skyPower = .55; }
    },
    updateShadows(focus: THREE.Vector3, dynamicShadows: boolean) {
      // 旧版・スマホ・低画質では抽出や作業バッファの確保も行わない。
      if (!enabled || !dynamicShadows) { buildings?.hide(); return; }
      if (buildings === undefined) buildings = createBuildingShadows(scene);
      buildings?.update(focus);
    },
    apply(base: Look, outside: number): Look {
      if (!enabled) return base;
      // 朝昼と悪天候での色かぶりを避ける。遠くまで見通せる夕方だけ、低い斜光と青紫の陰を対比させる。
      const smooth = THREE.MathUtils.smoothstep;
      const clear = smooth(base.fogFar, 900, 1750);
      const dusk = clear * smooth(base.night, .25, .6) * (1 - smooth(base.sunDir.y, .10, .30));
      const night = clear * smooth(base.night, .68, 1);
      this.skyPower = .55 - .24 * dusk + .12 * night;
      const look = dusk + night > 0 ? view : base;
      if (look === view) {
        copyLook(view, base);
        view.zenith.lerp(tint.setHex(0x222e61), dusk);
        view.cloudLit.lerp(tint.setHex(0xffb778), dusk);
        view.cloudShade.lerp(tint.setHex(0x594b75), dusk);
        view.hemiSky.lerp(tint.setHex(0xbac2ec), dusk * .78);
        view.hemiGround.lerp(tint.setHex(0x66433d), dusk);
        view.sunInt *= 1 + .09 * dusk;
        // 夜は月光で建物の輪郭を残し、街路からの暖かな照り返しで軒下の黒つぶれを抑える。
        view.hemiSky.lerp(tint.setHex(0x617bb0), night);
        view.hemiGround.lerp(tint.setHex(0x533c36), night);
        view.cloudShade.lerp(tint.setHex(0x141d35), night);
        view.zenith.lerp(tint.setHex(0x070e25), night);
      }
      reflection.value.copy(look.horizon).lerp(look.hemiSky, .35)
        .multiplyScalar(outside * (.08 + .12 * clear));
      return look;
    },
  };
}
