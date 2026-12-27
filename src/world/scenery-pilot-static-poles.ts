// 沿線の配電柱（架線柱とは別物）。地上の道路の直線区間にだけ、短い配電線をまとめて描く。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { mobileDisplay } from '../env/settings';
import { canvasTex } from './canvas-tex';
import { basePart, GeoBatch, M, P } from './batch';
import { cullByDistance } from './cull';

interface Pole { s: number; lat: number; p: THREE.Vector3; yaw: number; pattern: number; prev?: Pole }
const layouts = new WeakMap<GameContext, Pole[]>();

/** OSMデータを解放する前に、描画する道路端のうち設置できる地点だけを控える。 */
export function collectUtilityPoles(ctx: GameContext, footY: (s: number, lat: number) => number | undefined,
  clearSpan?: (s0: number, l0: number, s1: number, l1: number, pad: number) => boolean,
  order?: { s: number; lat: number; run: number; number(s: number, original: number): number }) {
  const poles: Pole[] = [];
  layouts.set(ctx, poles);
  const track = ctx.track;
  return (points: number[], width: number) => {
    if (width < 4.5 || width > 10) return;
    let prev: Pole | undefined;
    const first = 5, pitch = 29;
    let toNext = first;
    for (let j = 0; j + 3 < points.length; j += 2) {
      const s0 = points[j], lat0 = points[j + 1];
      const ds = points[j + 2] - s0, dl = points[j + 3] - lat0, len = Math.hypot(ds, dl);
      if (Math.abs(ds) < len * .87 || len < .1) { prev = undefined; toNext = first; continue; }
      if (order && width === 9 && Math.abs(s0 - order.s) < .001 && Math.abs(lat0 - order.lat) < .001) {
        toNext = first + Math.ceil((order.run - first) / pitch) * pitch - order.run;
      }
      const side = -Math.sign(ds * lat0);
      const offset = (width / 2 + .56) * side / len;
      for (; toNext <= len; toNext += pitch) {
        const s = s0 + toNext * ds / len - offset * dl, lat = lat0 + toNext * dl / len + offset * ds;
        const y = Math.abs(lat) > 56 || Math.abs(lat) < 11 ? undefined : footY(s, lat);
        if (y === undefined) { prev = undefined; continue; }
        const p = track.at(s, lat, 0); p.y = y;
        if (poles.some(o => Math.abs(o.s - s) < 12 && o.p.distanceToSquared(p) < 100)) { prev = undefined; continue; }
        const yaw = -track.trackAt(s).phi - Math.atan(dl / ds);
        if (prev && (Math.abs(prev.yaw - yaw) > .16 || prev.p.distanceToSquared(p) > 35 ** 2 ||
          (clearSpan && !clearSpan(prev.s, prev.lat, s, lat, 3)))) prev = undefined;
        const pattern = order?.number(s, poles.length) ?? poles.length;
        const pole: Pole = { s, lat, p, yaw, prev, pattern };
        poles.push(pole); prev = pole;
      }
      toNext -= len;
    }
  };
}

// 配電柱は1材質のまま。軸、金属ケース、管理札を同じ小さなテクスチャに収める。
const plain = [0, 0, 0, 0] as const;
const shaftRect = [.01, .26, .99, .99] as const;
const caseRect = [.52, .03, .98, .225] as const;
const labelRect = [.085, .03, .46, .225] as const;
function poleMap() {
  const rng = createRng(4384);
  const tex = canvasTex(128, 512, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 512);
    const patina = g.createLinearGradient(0, 0, 0, 384);
    patina.addColorStop(0, '#f3f5f3'); patina.addColorStop(.46, '#e9e7de');
    patina.addColorStop(.76, '#c3beab'); patina.addColorStop(1, '#736959');
    g.fillStyle = patina; g.fillRect(0, 0, 128, 384);
    for (let i = 0; i < 375; i++) {
      g.fillStyle = i % 2 ? '#54453722' : '#ffffff43';
      g.fillRect(rng() * 128, rng() * 320, 1 + rng() * 6, 3 + rng() ** 3 * 54);
    }
    // 腕金の根元とケーブル引き下ろしの固定帯。下にさび筋と陰を落とす。
    for (const y of [24, 80, 124, 272, 309]) {
      const rust = g.createLinearGradient(0, y, 0, y + 18);
      rust.addColorStop(0, '#492e21b3'); rust.addColorStop(1, '#65423200');
      g.fillStyle = rust; g.fillRect(0, y, 128, 18);
      g.fillStyle = '#545857'; g.fillRect(0, y - 2, 128, 4);
      g.fillStyle = '#abafb2'; g.fillRect(0, y - 2, 128, 1);
    }
    // ケースのリブと上縁。札は色帯だけにして実際の管理番号は使わない。
    for (let x = 68; x < 126; x += 5) {
      g.fillStyle = '#6b787b'; g.fillRect(x, 408, 2, 72);
      g.fillStyle = '#caced2'; g.fillRect(x + 2, 408, 2, 72);
    }
    g.fillStyle = '#343d45'; g.fillRect(66, 399, 60, 4); g.fillRect(66, 485, 60, 4);
    g.fillStyle = '#395566'; g.fillRect(12, 398, 46, 23);
    g.fillStyle = '#756e63'; g.fillRect(12, 480, 46, 11);
    for (const y of [431, 445, 459]) g.fillRect(21, y, 28, 5);
  });
  tex.name = 'pilot-utility'; tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 2;
  return tex;
}

export function buildUtilityPoles(ctx: GameContext, root: THREE.Group) {
  const poles = layouts.get(ctx);
  if (!poles) return;
  // 先端は細く、根元は今までの径のまま。面数は既存の6分割円柱と同一。
  const shaft = basePart(new THREE.CylinderGeometry(.35, .5, 1, 6));
  const concrete = [0xc8c7bc, 0xb6b5ad, 0xb3afa9, 0xb2b1a4];
  const compact = mobileDisplay();
  const chunks = new Map<number, { batch: GeoBatch; wires: number[] }>();
  // 片方だけ置くと不自然なため、前後に接続できない孤立した候補を落とす。
  const connected = new Set(poles.map(o => o.prev));
  poles.forEach(pole => {
    const { s, p, yaw, prev, pattern: i } = pole;
    if (!prev && !connected.has(pole)) return;
    const index = Math.floor(s / 220);
    if (!chunks.has(index)) chunks.set(index, { batch: new GeoBatch(new Set(['distribution']), compact), wires: [] });
    const { batch: b, wires } = chunks.get(index)!;
    b.parent = M(p.x, p.y, p.z, yaw).clone();
    b.add('distribution', shaft, M(0, 5.3, 0, 0, .32, 10.8, .32), concrete[i % 4], shaftRect);
    for (const y of [10.1, 7.25]) b.add('distribution', P.box, M(0, y, 0, 0, 1.78, .095, .12), 0x52575a, plain);
    for (const x of [-.72, .72]) b.add('distribution', P.cyl6, M(x, 10.23, 0, 0, .12, .19, .12), 0xddd9cc, plain);
    if (i % 4 === 0) {
      b.add('distribution', P.box, M(.31, 8.04, 0, 0, .89, .12, .18), 0x495154, plain);
      b.add('distribution', P.cyl, M(.47, 8.56, 0, 0, .54, 1.0, .54), 0x919b9e, caseRect);
    }
    // 防護帯と管理札。沿線の実際の管理番号は記載しない。
    b.add('distribution', P.cyl6, M(0, .78, 0, 0, .35, 1.34, .35), 0x393835, plain);
    for (const y of [.65, 1.18]) b.add('distribution', P.cyl6, M(0, y, 0, 0, .36, .16, .36), 0xe6bf51, plain);
    b.add('distribution', P.box, M(-Math.sign(pole.lat) * .146, 2.45, 0, 0, .048, .45, .30), 0xeeeade, labelRect);
    if (!prev) return;
    for (const [x, y] of [[-.72, 10.31], [.72, 10.31], [.48, 7.3]]) {
      const a = prev.p.clone().add(new THREE.Vector3(x * Math.cos(prev.yaw), y, -x * Math.sin(prev.yaw)));
      const end = p.clone().add(new THREE.Vector3(x * Math.cos(yaw), y, -x * Math.sin(yaw)));
      for (let k = 0; k < 6; k++) for (const u of [k / 6, (k + 1) / 6]) {
        wires.push(a.x + (end.x - a.x) * u, a.y + (end.y - a.y) * u - 1.45 * u * (1 - u), a.z + (end.z - a.z) * u);
      }
    }
  });
  if (!chunks.size) { layouts.delete(ctx); return; }
  const distribution = new THREE.MeshLambertMaterial({ name: 'utility-pole', vertexColors: true, map: poleMap() });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x3d4345 });
  for (const { batch, wires } of chunks.values()) {
    const group = new THREE.Group();
    const [mesh] = batch.build({ distribution }, group);
    // 512pxの小さなアトラス専用の正規化UV。座標1個につき1バイト。
    const uv = mesh.geometry.attributes.uv;
    const packed = Uint8Array.from(uv.array, x => Math.round(255 * x));
    mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(packed, 2, true));
    if (wires.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
      const cable = new THREE.LineSegments(geo, wireMat); cable.name = 'distribution-wire'; group.add(cable);
    }
    root.add(group); cullByDistance(ctx, group, 230);
  }
  layouts.delete(ctx);
}
