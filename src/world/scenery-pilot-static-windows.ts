// 既存の窓の位置と点灯色だけを保存。窓ごとの Mesh や追加の光源は作らない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { appearanceRng } from './north/appearance';
import { supportsSceneryPilot } from '../render/scenery-pilot-switch';
import { ChunkedBatch, M, P } from './batch';
import { buildCityDetails } from './scenery-pilot-urban';
import { cullByDistance } from './cull';

type Pane = [x: number, y: number, z: number, yaw: number, width: number, height: number, lamp: number, balcony: boolean];
// Replaced houses contribute only a balcony flag. Retain their place in
// the appearance sequence without ever emitting windows at the world origin.
type Slot = Pane | boolean;
const records = new WeakMap<GameContext, Slot[]>();

function projectPane(panes: Slot[]) {
  const transform = new THREE.Matrix4();
  return (parent: THREE.Matrix4 | null, local: THREE.Matrix4, lamp: number, balcony = false, discarded = false) => {
    if (discarded) { panes.push(balcony); return; }
    // GeoBatch の M は次の呼び出し時に上書きされるため、ここでワールド座標に直す。
    const m = (parent ? transform.multiplyMatrices(parent, local) : local).elements;
    panes.push([m[12], m[13], m[14], Math.atan2(m[8], m[10]), Math.hypot(m[0], m[2]), m[5], lamp, balcony]);
  };
}

export function collectPanes(ctx: GameContext) {
  if (!supportsSceneryPilot(ctx.route.id)) return;
  const panes: Slot[] = [];
  records.set(ctx, panes);
  return projectPane(panes);
}

/** 8通りの室内。カーテンの開き方、ブラインド、出窓の鉢や引き違いのサッシ。 */
function windowMap() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.save(); g.translate(i % 4 * 128, Math.floor(i / 4) * 128);
    const interior = g.createLinearGradient(0, 0, 0, 128);
    interior.addColorStop(0, '#70828c'); interior.addColorStop(1, '#334453');
    g.fillStyle = interior; g.fillRect(0, 0, 128, 128);
    if (i === 2 || i === 6) {
      for (let y = 3; y < (i === 2 ? 67 : 118); y += 7) {
        g.fillStyle = '#899393'; g.fillRect(2, y, 124, 5);
        g.fillStyle = '#b6b9ad'; g.fillRect(2, y, 124, 1);
      }
    } else {
      const width = [14, 35, 0, 63, 9, 47, 0, 24][i];
      for (const x of [1, 127 - width]) {
        g.fillStyle = ['#9d9e94', '#8ca0a7', '#9f9486', '#ad9f91'][i % 4];
        g.fillRect(x, 0, width, 128);
        for (let j = 0; j < width - 4; j += 7) {
          g.fillStyle = '#20263640'; g.fillRect(x + j, 0, 3, 128);
          g.fillStyle = '#ffffff28'; g.fillRect(x + j + 3, 0, 1, 128);
        }
      }
    }
    if (i % 3 === 1) {
      g.fillStyle = '#855a3f'; g.fillRect(33, 105, 19, 17);
      g.fillStyle = '#314839';
      for (let k = -2; k <= 2; k++) {
        g.beginPath(); g.ellipse(42 + k * 6, 95 + k * k * 2, 4, 14, k * .49, 0, 2 * Math.PI); g.fill();
      }
    }
    g.fillStyle = '#131923';
    g.fillRect(0, 0, 128, 6); g.fillRect(0, 121, 128, 7);
    g.fillRect(0, 0, 5, 128); g.fillRect(123, 0, 5, 128); g.fillRect(62, 0, 5, 128);
    g.fillStyle = '#76838b'; g.fillRect(66, 6, 1, 115); g.fillRect(4, 121, 120, 2);
    g.restore();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function windowMaterial(ctx: GameContext) {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, map: windowMap(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  // 遠い街と空の映り込みを、窓の法線と視線の角度で近似。毎フレームの反射用レンダリングはしない。
  // 灯りは town-jp の夜間点灯と同じ窓・同じ色。曇天・夕方は環境の空色を参照する。
  const night = { value: ctx.light.night };
  ctx.events.on('frame', () => { night.value = ctx.light.night; });
  mat.onBeforeCompile = shader => {
    shader.uniforms.paneSky = { value: ctx.env.sky };
    shader.uniforms.paneNight = night;
    shader.vertexShader = 'varying vec2 paneReflection;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 eye = normalize(cameraPosition - position);
      float edge = 1.0 - abs(dot(eye, normal));
      vec3 ray = reflect(-eye, normal);
      paneReflection = vec2(ray.y + 0.04 * ray.x, 0.16 + 0.48 * edge * edge);
    `);
    shader.fragmentShader = 'varying vec2 paneReflection; uniform vec3 paneSky; uniform float paneNight;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        float glazing = smoothstep(0.017, 0.055, diffuseColor.b);
        vec3 reflected = paneSky * mix(0.19, 0.93, smoothstep(-0.17, 0.16, paneReflection.x));
        vec3 room = mix(diffuseColor.rgb * 0.73, diffuseColor.rgb * 0.08 +
          vColor.rgb * (0.40 + diffuseColor.r) * glazing, paneNight);
        diffuseColor.rgb = mix(room, reflected, paneReflection.y * glazing * (1.0 - 0.8 * paneNight));
      `);
  };
  mat.customProgramCacheKey = () => 'pilot-glass-v1';
  return mat;
}

export function buildPilotWindows(ctx: GameContext, root: THREE.Group) {
  const panes = records.get(ctx);
  if (!panes) return;
  buildCityDetails(ctx, root, projectPane(panes));
  if (!panes.length) return;
  const next = appearanceRng(ctx.route, 'window', panes.length, 73488), batches = new ChunkedBatch(1, new Set(['glass']));
  // Z 方向に150mずつまとめ、カメラから遠い窓を一括で隠す。
  for (const slot of panes) {
    const rng = next();
    const balcony = typeof slot === 'boolean' ? slot : slot[7];
    const i = Math.floor(rng() * 8), u = (i % 4) / 4, v = Math.floor(i / 4) / 2;
    const linen = balcony && rng() <= .17 ? [rng(), rng(), rng(), rng()] : null;
    if (typeof slot === 'boolean') continue;
    const [x, y, z, yaw, width, height, lamp] = slot;
    const batch = batches.at(Math.floor(z / 150));
    batch.add('glass', P.plane, M(x, y, z, yaw, width, height), lamp,
      [u + .004, v + .008, u + .246, v + .492]);
    if (!linen) continue;
    // マンションの手すり（窓から1.26m、厚さ8cm）に掛けたタオル。外側の面と折り返し。
    const dx = Math.sin(yaw), dz = Math.cos(yaw), offset = width * (linen[0] - .5) * .48;
    const px = x + dz * offset, pz = z - dx * offset;
    const w = .5 + linen[1] * .42, h = .46 + linen[2] * .32;
    const color = [0xd9d6c7, 0xa7bdc5, 0xb09894, 0xb9bbab][Math.floor(linen[3] * 4)];
    const top = y - .06;
    const towel = (dy: number, hh: number, col: number, d: number) =>
      batch.add('linen', P.plane, M(px + dx * d, top - dy, pz + dz * d, yaw, w, hh), col);
    towel(h / 2, h, color, 1.315);
    towel(h - .07, .036, 0x768293, 1.32);
    batch.add('linen', P.plane, M(px + dx * 1.26, top, pz + dz * 1.26, yaw, w, .12, 1, -Math.PI / 2), color);
  }
  const material = { glass: windowMaterial(ctx), linen: new THREE.MeshLambertMaterial({ vertexColors: true }) };
  for (const chunk of batches.build(material, root)) cullByDistance(ctx, chunk, 180);
  records.delete(ctx);
}
