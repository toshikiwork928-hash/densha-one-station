// 既存のホーム・高架・舗装面にだけマップを足す。切替で照明や走行状態を作り直さない。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { supportsSceneryPilot, type SceneryPilotLayer } from '../render/scenery-pilot-switch';
import { buildPilotWindows } from './scenery-pilot-static-windows';
import { buildPilotGrass } from './scenery-pilot-static-grass';
import { envelopeMap, envelopeUv, retailMap } from './scenery-pilot-static-facades';
import { buildUtilityPoles } from './scenery-pilot-static-poles';

type Surface = 'wall' | 'slab' | 'road' | 'envelope';

/** 明暗の乗算用。ざらつきはミップマップに焼き込み、走行時に遠くの粒がちらつかないようにする。 */
function finish(kind: Surface) {
  if (kind === 'envelope') return envelopeMap();
  const rng = createRng(kind === 'wall' ? 732 : kind === 'slab' ? 817 : 915);
  const canvas = document.createElement('canvas');
  const w = canvas.width = 512, h = canvas.height = kind === 'wall' ? 96 : kind === 'road' ? 512 : 256;
  const g = canvas.getContext('2d')!;
  const pixels = g.createImageData(w, h);
  const grain = kind === 'road' ? 88 : 43;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = 229 + (rng() - .5) * grain;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
    pixels.data[i + 3] = 255;
  }
  g.putImageData(pixels, 0, 0);
  // 大きな色むらを重ねる。境界をまたぐ模様は隣のタイルにも描いておく。
  for (let i = 0; i < 90; i++) {
    const cx = rng() * w, cy = rng() * h, r = 5 + rng() * 70;
    for (const x of [cx, cx - w, cx + w]) for (const y of [cy, cy - h, cy + h]) {
      if (x < -r || x > w + r || y < -r || y > h + r) continue;
      const tint = g.createRadialGradient(x, y, 0, x, y, r);
      tint.addColorStop(0, i % 2 ? '#342c201b' : '#ffffff74'); tint.addColorStop(1, '#ffffff00');
      g.fillStyle = tint; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }
  if (kind === 'road') {
    // 再舗装の跡と不規則に枝分かれする補修材の線。白線・公園・水面は除外する。
    for (const [x, y, a, b] of [[46, 107, 79, 127], [258, 347, 175, 56], [152, 282, 50, 43]]) {
      g.fillStyle = '#352e302a'; g.fillRect(x, y, a, b);
      g.lineWidth = 1.4; g.strokeStyle = '#1515175c'; g.strokeRect(x, y, a, b);
    }
    for (let i = 0; i < 7; i++) {
      const x = 60 + rng() * 280, y = 100 + rng() * 280;
      g.beginPath(); g.moveTo(x, y);
      let dy = 0;
      for (let j = 1; j < 25; j++) {
        dy += (rng() - .5) * 12;
        g.lineTo(x + j * 5, y + dy);
        if (j === 12) { g.lineTo(x + j * 5 + 8, y + dy + 16); g.moveTo(x + j * 5, y + dy); }
      }
      g.lineWidth = .7 + rng() * 1.3; g.strokeStyle = '#28252a86'; g.stroke();
    }
    g.fillStyle = '#fff'; g.fillRect(0, h - 2, 2, 2); // 舗装以外の三角形のUV
  } else {
    // 目地と、面ごとの打設時期の違い。高欄は下端の汚れ、型枠の穴、雨だれも描く。
    for (let x = 0; x < w; x += 128) {
      g.fillStyle = 'rgba(58,47,36,' + (rng() * .15) + ')'; g.fillRect(x, 0, 128, h);
      g.fillStyle = '#25282694'; g.fillRect(x, 0, 2, h);
      g.fillStyle = '#ffffffbd'; g.fillRect(x + 2, 0, 1, h);
    }
    if (kind === 'wall') {
      for (let i = 0; i < 125; i++) {
        const x = 2 + rng() * (w - 12), len = 8 + rng() ** 2 * 72;
        const drip = g.createLinearGradient(0, 6, 0, len + 6);
        drip.addColorStop(0, '#47362154'); drip.addColorStop(1, '#544c3c00');
        g.fillStyle = drip; g.fillRect(x, 6, .5 + rng() ** 3 * 9, len);
      }
      const dirt = g.createLinearGradient(0, h * .63, 0, h);
      dirt.addColorStop(0, '#34321d00'); dirt.addColorStop(1, '#26281fae');
      g.fillStyle = dirt; g.fillRect(0, h * .63, w, h);
      g.fillStyle = '#fff9'; g.fillRect(0, 0, w, 5);
      g.fillStyle = '#38363076'; g.fillRect(0, 5, w, 2);
      for (let x = 23; x < w; x += 64) for (const y of [21, 70]) {
        g.fillStyle = '#fff9'; g.fillRect(x, y + 2, 3, 2);
        g.fillStyle = '#272523a0'; g.beginPath(); g.arc(x + 1.5, y + 1, 1.45, 0, Math.PI * 2); g.fill();
      }
    } else {
      for (let y = 0; y < h; y += 64) {
        g.fillStyle = '#35353172'; g.fillRect(0, y, w, 1.4);
        g.fillStyle = '#fff9'; g.fillRect(0, y + 1.4, w, .9);
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.name = 'pilot-' + kind;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

/** 線路に沿って伸びる高欄は、勾配でも汚れの下端が地覆に沿うように展開する。 */
function surfaceUv(geo: THREE.BufferGeometry, kind: Surface) {
  if (kind === 'envelope') return envelopeUv(geo);
  const { position: p, normal: n, color } = geo.attributes;
  const uv = new THREE.BufferAttribute(new Float32Array(2 * p.count), 2);
  if (kind === 'wall') {
    let length = 0;
    for (let i = 0; i < p.count; i += 4) {
      if (i) length += Math.hypot(p.getX(i) - p.getX(i - 4), p.getZ(i) - p.getZ(i - 4));
      // structures.ts の高欄断面は外下・外上・内上・内下の4点。
      uv.setXY(i, length / 8, .012); uv.setXY(i + 1, length / 8, .956);
      uv.setXY(i + 2, length / 8, .992); uv.setXY(i + 3, length / 8, .012);
    }
    return uv;
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (kind === 'road') {
      // town-pavement は舗装のほか白線や広場・水面も同じバッチ。暗い無彩色の舗装だけに模様を付ける。
      if (color && (color.getX(i) > .18 || Math.abs(color.getZ(i) - color.getX(i)) > .05)) {
        uv.setXY(i, 1 / 512, 1 / 512);
      } else uv.setXY(i, x / 14, z / 14);
    } else {
      // 面ごとに頂点が独立する橋脚とホームは側面にも目地を通す。
      const side = (geo instanceof THREE.BoxGeometry || !geo.index) && Math.abs(n.getY(i)) < .5;
      uv.setXY(i, (side && Math.abs(n.getZ(i)) > .7 ? x : z) / 12, (side ? y : x) / 6);
    }
  }
  return uv;
}

/** 共有材質を他コースに持ち越さないよう、初期化時にこのシーンの床版・高欄・ホームの材質を分離する。
 * イラスト風・天候の処理はこの後に材質を参照するため、以降は材質自体を入れ替えず map だけ切り替える。 */
export function attachPilotStatic(ctx: GameContext): SceneryPilotLayer {
  if (!supportsSceneryPilot(ctx.route.id)) return { setEnabled() {} };
  const mats = new Map<THREE.MeshLambertMaterial, Surface>();
  const clones = new Map<string, THREE.MeshLambertMaterial>();
  const parts: { geo: THREE.BufferGeometry; kind: Surface }[] = [];
  const coordinates: { geo: THREE.BufferGeometry; original?: THREE.BufferGeometry['attributes'][string]; uv: THREE.BufferAttribute }[] = [];
  let retail: { mat: THREE.MeshLambertMaterial; original: THREE.Texture; map?: THREE.Texture } | undefined;
  ctx.scene.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshLambertMaterial)) return;
    let mat = mesh.material;
    const name = mat.name;
    if (mat.userData.northPaving) return; // Preserve per-platform roof length and local shadow shader.
    if (name === 'town-retail' && mat.map) {
      retail = { mat, original: mat.map };
      return;
    }
    const road = name === 'town-pavement' || name === 'crossing-road';
    const envelope = !!mesh.geometry.userData.partRanges;
    if (!road && !envelope && name !== 'platform-slab' && name !== 'viaduct-concrete') return;
    const kind = envelope ? 'envelope' : road ? 'road' : mesh.name === 'viaduct-parapet' ? 'wall' : 'slab';
    if (!road && !mat.userData.concourse) {
      // Concourse slabs are already unique per island. Cloning drops the light shader.
      const key = name + kind;
      if (!clones.has(key)) clones.set(key, mat.clone());
      mesh.material = mat = clones.get(key)!;
      if (envelope) mat.name = 'town-envelope';
    }
    mats.set(mat, kind);
    parts.push({ geo: mesh.geometry, kind });
  });
  let root: THREE.Group | undefined;
  const maps = new Map<Surface, THREE.Texture>();
  return {
    setEnabled(enabled) {
      if (!root && !enabled) return;
      if (!root) {
        const detail = new THREE.Group(); detail.name = 'scenery-pilot-static';
        buildPilotWindows(ctx, detail);
        buildPilotGrass(ctx, detail);
        buildUtilityPoles(ctx, detail);
        if (retail) retail.map = retailMap(retail.original);
        detail.traverse(o => { o.userData.noShadow = true; });
        for (const { geo, kind } of parts) {
          if (!maps.has(kind)) maps.set(kind, finish(kind));
          coordinates.push({ geo, original: geo.attributes.uv, uv: surfaceUv(geo, kind) });
        }
        parts.length = 0;
        ctx.scene.add(detail); root = detail;
      }
      root.visible = enabled;
      for (const { geo, original, uv } of coordinates) {
        if (enabled) geo.setAttribute('uv', uv);
        else if (original) geo.setAttribute('uv', original);
        else geo.deleteAttribute('uv');
      }
      if (retail) retail.mat.map = retail.mat.emissiveMap = enabled ? retail.map! : retail.original;
      for (const [mat, kind] of mats) {
        const map = enabled ? maps.get(kind)! : null;
        if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      }
    },
  };
}
