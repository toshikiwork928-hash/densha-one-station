import { terminalChairs } from './north/chairs';
import { nambaThroat, yardTints } from './north/yard';
import { railBounds } from './north/rail-bounds';
import { koyaAtlas } from './field/koya';
import { fieldSkin } from './field/south-finish';
import { southAtlas } from './field/south';
import { shadeTrack } from './field/placement';
// 線路（バラスト・レール・枕木）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameContext } from '../core/context';
import type { Track } from '../route/track';
import { islandOffset, islandZones, loopShape, loopZones, profileTransitions, trackLines, type LoopZone, type TrackLine } from '../route/service';
import { cullByDistance } from './cull';
import { surveyedBranch } from './branch-frames';

const GAUGE = 0.535; // 軌間の半分 [m]
/** 分岐器の長枕木を使う線間隔の上限 [m]。枕木長 2.0m より十分広がったら各線の独立した枕木に分ける（長枕木の長さ = 線間隔 + 2.0） */
const LONG_SLEEPER_MAX_GAP = 2.6;
const ballastTone = (s: number, j: number) => Math.min(1, Math.max(.72, .88 + .045 * Math.sin(s * .19 + j * 1.7) + .018 * Math.sin(s * .71)));
const railTone = (s: number, j: number) => Math.min(1, Math.max(.78, .94 + .035 * Math.sin(s * .13 + j * 2.1)));
const sleeperTone = (s: number, out: THREE.Color) => {
  const v = .88 + .06 * Math.sin(s * .23);
  return out.setRGB(v * .76, v * .69, v * .61);
};
const sleeperColor = new THREE.Color();

/** 線路に沿った押し出しメッシュ。profile = [横位置, 高さ][] */
export function extrudeAlong(track: Track, profile: [number, number][], s0: number, s1: number, step: number, mat: THREE.Material): THREE.Mesh {
  const n = Math.ceil((s1 - s0) / step) + 1, m = profile.length;
  const pos = new Float32Array(n * m * 3), idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = track.trackAt(Math.min(s0 + i * step, s1));
    for (let j = 0; j < m; j++) {
      const [l, y] = profile[j], k = (i * m + j) * 3;
      pos[k] = t.x + t.rx * l; pos[k + 1] = y + t.y; pos[k + 2] = t.z + t.rz * l;
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

/** 断面が s で変わる押し出しメッシュ（待避線・分岐器用）。fn(s) = [横位置, 高さ][]（点数一定） */
export function extrudeFn(track: Pick<Track, 'trackAt'>, fn: (s: number) => [number, number][], s0: number, s1: number, step: number, mat: THREE.Material,
  tone?: (s: number, profileIndex: number) => number): THREE.Mesh {
  const n = Math.ceil((s1 - s0) / step) + 1, m = fn(s0).length;
  const tint = tone === ballastTone ? yardTints.get(mat) : undefined;
  const uv = tone === ballastTone ? new Float32Array(n * m * 2) : undefined;
  const pos = new Float32Array(n * m * 3), colors = tone ? new Float32Array(n * m * 3) : undefined, idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = Math.min(s0 + i * step, s1), t = track.trackAt(s), prof = fn(s);
    for (let j = 0; j < m; j++) {
      const [l, y] = prof[j], k = (i * m + j) * 3;
      pos[k] = t.x + t.rx * l; pos[k + 1] = y + t.y; pos[k + 2] = t.z + t.rz * l;
      if (uv) {
        const offset = (i * m + j) * 2;
        uv[offset] = (l - prof[0][0]) / 3.2;
        uv[offset + 1] = s / 3.2;
      }
      if (colors) { const c = tone!(s, j); colors[k] = c; colors[k + 1] = c; colors[k + 2] = c;
        if(tint){
          const fill=tint(s,l,colors,k);
          if(y>.2)pos[k+1]+=fill;
        }
      }
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);
  if(tone===railTone||tone===ballastTone)railBounds(mesh,mat,n,m);
  return mesh;
}

/** 2面4線駅の待避線1本（base = 本線の横位置、off = 本線からの振れ） */
export interface LoopTrack { z: LoopZone & { index: number }; base: number; off: number; lat(s: number): number }

/** 待避線の一覧（自線側は左、対向線側は右へ鏡像） */
export function loopTracks(ctx: GameContext): LoopTrack[] {
  const L0 = Math.min(...ctx.route.tracks), L1 = Math.max(...ctx.route.tracks);
  // 海浜公園は一方向だけの第3線。両側へ鏡像の4線を生成しない。
  return loopZones(ctx.route).filter(z => ctx.route.stations[z.index].layout !== 'hamadera').flatMap(z => [
    { z, base: L0, off: z.lat },
    ...(L1 !== L0 ? [{ z, base: L1, off: -z.lat }] : []),
  ].map(o => ({ ...o, lat: (s: number) => o.base + o.off * loopShape(z, s) })));
}

/** 砕石の明暗を繰り返し模様に焼き込み、遠くではミップマップでちらつきを抑える。 */
function ballastTexture(detail: boolean) {
  const size = 256, pixels = new Uint8Array(size * size * 4);
  let seed = 4221;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < size * size; i++) pixels.set([93, 91, 90, 255], i * 4);
  for (let stone = 0; stone < 7800; stone++) {
    const x = Math.floor(random() * size), y = Math.floor(random() * size);
    const r = 1.1 + random() * 2.8, skew = random() - .5, tone = 135 + 92 * random();
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      if (Math.abs(a + b * skew) + Math.abs(b) * .85 > r) continue;
      const v = Math.min(255, tone + (a - b) * 9);
      const off = (((y + b + size) % size) * size + (x + a + size) % size) * 4;
      if (detail) {
        // Stone facets, dark seams and scattered warm mineral tones. Wrapped on both axes.
        const edge = Math.abs(a + b * skew) + Math.abs(b) * .85;
        const face = Math.max(0, Math.min(255, v - (edge > r - .5 && a - b < 0 ? 27 : 0)));
        const warm = (stone % 7) - 3;
        pixels[off] = face + Math.max(0, Math.min(warm, 255 - face));
        pixels[off + 1] = face;
        pixels[off + 2] = Math.max(0, Math.min(255, face - warm * 2));
      } else {
        pixels[off] = v; pixels[off + 1] = v; pixels[off + 2] = v;
      }
    }
  }
  if (detail) {
    // Jittered, periodic Voronoi stones. Keep a visible dark joint instead of piling noise on noise.
    const cells = 45, cell = size / cells;
    const hash = (x: number, y: number, k: number) => {
      const ix = (x + cells) % cells, iy = (y + cells) % cells;
      let h = Math.imul(ix + 121, 0x45d9f3b) ^ Math.imul(iy + 377, 0x27d4eb2d) ^ Math.imul(k + 59, 0x165667b1);
      h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const bx = Math.floor(x / cell), by = Math.floor(y / cell);
      let first = Infinity, second = Infinity, dx = 0, dy = 0, sx = 0, sy = 0;
      for (let j = by - 1; j <= by + 1; j++) for (let i = bx - 1; i <= bx + 1; i++) {
        const rx = x - (i + .13 + .74 * hash(i, j, 1)) * cell;
        const ry = y - (j + .13 + .74 * hash(i, j, 2)) * cell;
        const d = rx * rx + ry * ry;
        if (d < first) { second = first; first = d; dx = rx; dy = ry; sx = i; sy = j; }
        else if (d < second) second = d;
      }
      const gap = Math.sqrt(second) - Math.sqrt(first);
      const grain = hash(x, y, 5) - .5;
      const light = Math.min(255, Math.max(0, 120 + 94 * hash(sx, sy, 3) + (dx - dy) * 4 +
        25 * grain - Math.max(0, 1 - gap / .7) * 47));
      const warm = (hash(sx, sy, 4) - .5) * 13;
      pixels.set([light + warm, light, light - warm * 1.4, 255], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** 枕木上端の微小面取り。支持の位置、上面の高さ、最大外形は既存の箱と同じ。 */
function sleeperBevel(): THREE.BufferGeometry {
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const ring = (x: number, y: number, z: number) => [[-x,y,-z],[-x,y,z],[x,y,z],[x,y,-z]];
  const lower = ring(1,-.07,.11), edge = ring(1,.058,.11), upper = ring(.988,.07,.098);
  const quad = (a: number[], b: number[], c: number[], d: number[]) => {
    const i = positions.length / 3;
    positions.push(...a,...b,...c,...d); uv.push(0,0,0,1,1,1,1,0);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  };
  quad(upper[0],upper[1],upper[2],upper[3]);
  quad(lower[3],lower[2],lower[1],lower[0]);
  for (let i = 0; i < 4; i++) {
    const j = (i+1) % 4;
    quad(lower[i],lower[j],edge[j],edge[i]);
    quad(edge[i],edge[j],upper[j],upper[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(indices); g.computeVertexNormals();
  return g;
}

/** 近景の締結金具。既存枕木と同じ距離・自線座標を使い、飾りだけを1 drawへ集約。 */
function attachNearFasteners(ctx: GameContext, loops: LoopTrack[], chairs: ReturnType<typeof terminalChairs>): void {
  const { route, track, state, scene, events } = ctx;
  const box = (x: number, y: number, w: number, h: number, d: number) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
  const g = mergeGeometries([
    box(0, .343, .238, .019, .176), // レール下の締結板
    box(-.091, .362, .058, .026, .064), box(.091, .362, .058, .026, .064),
  ])!;
  const mat = new THREE.MeshLambertMaterial({ color: 0x504339 });
  const max = (Math.ceil(64 / .65) + 4) * route.tracks.length * 4;
  const mesh = new THREE.InstancedMesh(g, mat, max);
  mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'near-rail-fasteners';
  mesh.userData.noShadow = true; scene.add(mesh);
  const q = new THREE.Quaternion(), e = new THREE.Euler(), matrix = new THREE.Matrix4(), unit = new THREE.Vector3(1, 1, 1);
  let last = NaN;
  events.on('frame', () => {
    const center = Math.round(state.train.s / 8) * 8;
    if (last === center) return;
    last = center;
    const origin = route.extent.from;
    let count = 0;
    const show = (s: number, lat: number) => {
      for (const rail of [-GAUGE, GAUGE]) {
        if (count >= max) break;
        matrix.compose(track.at(s, lat + rail, 0), q, unit);
        mesh.setMatrixAt(count++, matrix);
      }
    };
    for (let k = Math.max(0, Math.ceil((center - 32 - origin) / .65)); origin + k * .65 < Math.min(route.extent.to, center + 32); k++) {
      const s = origin + k * .65;
      if(chairs?.inside(s))continue;
      q.setFromEuler(e.set(0, -track.trackAt(s).phi, 0));
      for (const lane of route.tracks) {
        if (route.hiddenTracks?.some(h => h.track === lane && s >= h.from && s <= h.to)) continue;
        const main = lane + islandOffset(route, lane, s);
        const loop = loops.find(o => o.base === lane && s > o.z.inFrom && s < o.z.outTo);
        show(s, loop && Math.abs(loop.lat(s) - lane) < LONG_SLEEPER_MAX_GAP ? lane : main);
        if (loop && Math.abs(loop.lat(s) - lane) > .25) show(s, loop.lat(s));
      }
    }
    mesh.count = count; mesh.instanceMatrix.needsUpdate = true;
  });
}

export function buildTrackMesh(ctx: GameContext): void {
  const { scene, track, route } = ctx, { trackAt, at } = track;
  const TS0 = route.extent.from, TS1 = route.extent.to;
  const detail = !!koyaAtlas(ctx) || route.theme !== 'mountain' && route.lineId !== 'mountain';
  const matBallast = new THREE.MeshLambertMaterial({ color: 0x98938b, map: ballastTexture(detail), vertexColors: true, side: THREE.DoubleSide });
  const matRail = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, vertexColors: true, metalness: .8, roughness: .35, side: THREE.DoubleSide });
  if (detail) {
    // Differentiate polished railhead from the weathered web on the existing strip.
    // World-up projections are computed in model space without extra geometry or draws.
    matRail.onBeforeCompile = shader => {
      shader.vertexShader = 'varying float vRailHead;\n' + shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\n vRailHead = clamp(abs(normal.y), 0.0, 1.0);',
      );
      shader.fragmentShader = 'varying float vRailHead;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(0.79, 0.64, 0.54), vec3(1.44, 1.42, 1.39), smoothstep(0.16, 0.59, vRailHead));',
      );
    };
  }
  matRail.name = 'running-rails';
  const matSleeper = new THREE.MeshLambertMaterial({ color: 0x6b6259 });
  const atlasSouth=southAtlas(ctx)??koyaAtlas(ctx);
  if(atlasSouth&&detail){fieldSkin(ctx,matRail,atlasSouth,'rail');fieldSkin(ctx,matBallast,atlasSouth,'bed');fieldSkin(ctx,matSleeper,atlasSouth,'ties');}
  if (detail) {
    const size = 64, rgba = new Uint8Array(size * size * 4);
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
      const v = 224 + Math.round(9 * Math.sin(z * 1.8 + Math.sin(x * .16 + z)) +
        7 * Math.sin(z * 4.4 - x * .24) + 4 * Math.cos(z * 2.9 + x * 2.1));
      rgba.set([v, v, v, 255], (z * size + x) * 4);
    }
    const map = new THREE.DataTexture(rgba, size, size);
    map.generateMipmaps = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    matSleeper.map = map;
    matSleeper.color.setHex(0x786d62); // 粒の平均値を補償し、枕木が不自然に暗くならないようにする。
  }
  // 島式1面2線駅の区間は線路が左右へ開く（S字）ので断面を s ごとに求める。それ以外は直線の押し出し
  shadeTrack(ctx,[matRail,matBallast,matSleeper]);
  nambaThroat(ctx,matBallast,matRail);
  const chairs=detail?terminalChairs(ctx,GAUGE):undefined;
  const isl = islandZones(route);
  for (const c of route.tracks) {
    let a = TS0;
    // 横位置が変わる線（複々線・頭端駅の番線への振れ）: S字の区間は細かい断面、それ以外は従来の刻み
    const prof = route.trackProfiles?.[String(c)];
    if (prof) {
      const l = (s: number) => c + islandOffset(route, c, s);
      const fine = [...profileTransitions(prof).map(t => [t.from, t.to]), ...isl.map(z => [z.inFrom, z.outTo])].sort((p, q) => p[0] - q[0]);
      const cuts: [number, number, boolean][] = [];
      let q0 = TS0;
      for (const [f0, f1] of fine) {
        const a = Math.max(q0, f0), b = Math.min(TS1, f1);
        if (b <= a) continue;
        if (a > q0) cuts.push([q0, a, false]);
        cuts.push([a, b, true]); q0 = b;
      }
      if (q0 < TS1) cuts.push([q0, TS1, false]);
      // 単線区間（route.hiddenTracks）は他の線と重なっているので、その範囲は描かない
      const shown: [number, number, boolean][] = [];
      for (const [s0, s1, f] of cuts) {
        let from = s0;
        for (const h of (route.hiddenTracks ?? []).filter(q => q.track === c).sort((p, q) => p.from - q.from)) {
          if (h.to <= from || h.from >= s1) continue;
          if (h.from > from) shown.push([from, h.from, f]);
          from = Math.max(from, h.to);
        }
        if (s1 > from) shown.push([from, s1, f]);
      }
      for (const [s0, s1, f] of shown) {
        if (s1 - s0 < .5) continue;
        scene.add(extrudeFn(track, s => { const m = l(s); return [[m - 2.3, 0.0], [m - 1.4, 0.22], [m + 1.4, 0.22], [m + 2.3, 0.0]]; }, s0, s1, f ? 2 : 4, matBallast, ballastTone));
        for (const g of [-GAUGE, GAUGE])
          scene.add(extrudeFn(track, s => { const r = l(s) + g; return [[r - .035, .24], [r - .035, .38], [r + .035, .38], [r + .035, .24]]; }, s0, s1, f ? 1 : 3, matRail, railTone));
      }
      continue;
    }
    const piece = (s0: number, s1: number, island: boolean) => {
      if (s1 - s0 < 1) return;
      const l = (s: number) => c + (island ? islandOffset(route, c, s) : 0);
      scene.add(extrudeFn(track, s => { const m = l(s); return [[m - 2.3, 0.0], [m - 1.4, 0.22], [m + 1.4, 0.22], [m + 2.3, 0.0]]; }, s0, s1, island ? 2 : 4, matBallast, ballastTone));
      for (const g of [-GAUGE, GAUGE])
        scene.add(extrudeFn(track, s => { const r = l(s) + g; return [[r - .035, .24], [r - .035, .38], [r + .035, .38], [r + .035, .24]]; }, s0, s1, island ? 1 : 3, matRail, railTone));
    };
    for (const z of isl) {
      const z0 = Math.max(TS0, z.inFrom), z1 = Math.min(TS1, z.outTo);
      if (z1 <= a) continue;
      piece(a, z0, false); piece(z0, z1, true); a = z1;
    }
    piece(a, TS1, false);
  }
  // 枕木（200m ごとの InstancedMesh。遠方は距離カリング）
  {
    const geo = detail ? sleeperBevel() : new THREE.BoxGeometry(2.0, 0.14, 0.22), sp = 0.65, CH = 200;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    const loops = loopTracks(ctx), wide = new THREE.Vector3();
    chairs?.fan.lay(geo,matSleeper);
    if (detail) attachNearFasteners(ctx, loops,chairs);
    // 堺市の2021年9月の現地写真で読める石津川8号の仮上り線前後に限定。
    // https://www.city.sakai.lg.jp/shisei/toshi/rittaisuishin/honsen/shincyoku/dai2.images/2_202109.jpg
    // 他区間は運転方向・施工時期別の材質確認が済むまで推測で置き換えない。
    const pcSample = detail ? route.crossings?.find(x => /^(?:[abu])*suwanomori$/.test(x.id)) : undefined;
    const pcLane = pcSample && /u[ab]*suwanomori$/.test(pcSample.id) ? Math.min(...route.tracks) : Math.max(...route.tracks);
    const pcMat = pcSample ? new THREE.MeshLambertMaterial({ color: 0xb3b0a6 }) : undefined;
    const pc = pcMat ? new THREE.InstancedMesh(geo, pcMat, Math.ceil(24 / sp) + 1) : undefined;
    let pcCount = 0;
    for (let s0 = TS0; s0 < TS1; s0 += CH) {
      const s1 = Math.min(TS1, s0 + CH), cnt = Math.ceil((s1 - s0) / sp) * route.tracks.length * 2;
      const inst = new THREE.InstancedMesh(geo, matSleeper, cnt);
      let i = 0;
      for (let k = Math.ceil((s0 - TS0) / sp); TS0 + k * sp < s1 && i < cnt - 1; k++) for (const c of route.tracks) {
        const s = TS0 + k * sp, t = trackAt(s); q.setFromEuler(e.set(0, -t.phi, 0));
        if (route.hiddenTracks?.some(h => h.track === c && s >= h.from && s <= h.to)) continue; // 単線区間: 重なっている線の枕木は作らない
        const lp = loops.find(o => o.base === c && s > o.z.inFrom && s < o.z.outTo);
        const d = lp ? lp.lat(s) - c : 0;
        const co = c + islandOffset(route, c, s); // 島式ホーム駅の S字
        if(chairs?.fan.here(s))continue;
        chairs?.record(s,co,t.phi,.34);
        if (lp && Math.abs(d) < LONG_SLEEPER_MAX_GAP) {
          // 分岐器の入口・出口付近: 本線と分岐線にまたがる長枕木（線間隔が枕木長より広がるまで）
          const si = i++; inst.setMatrixAt(si, m4.compose(at(s, c + d / 2, .27), q, wide.set((Math.abs(d) + 2) / 2, 1, 1))); inst.setColorAt(si, sleeperTone(s, sleeperColor));
          continue;
        }
        if (pc && pcSample && c === pcLane && Math.abs(s - pcSample.s) <= 12 && pcCount < pc.instanceMatrix.count) {
          const mix = .86 + .10 * Math.sin(s * 9.41) ** 2;
          pc.setMatrixAt(pcCount, m4.compose(at(s, co, .27), q, one));
          pc.setColorAt(pcCount++, sleeperColor.setRGB(mix,mix,mix * .99));
        } else {
          const si = i++; inst.setMatrixAt(si, m4.compose(at(s, co, .27), q, one));
          const color=sleeperTone(s,sleeperColor);
          inst.setColorAt(si,chairs?.tint(s,co,color)??color);
        }
        if (lp) { const li = i++; inst.setMatrixAt(li, m4.compose(at(s, c + d, .27), q, one)); inst.setColorAt(li, sleeperTone(s + .17, sleeperColor)); }
      }
      inst.count = i; inst.computeBoundingSphere(); scene.add(inst);
      cullByDistance(ctx, inst, 700);
    }
    if (pc && pcCount) {
      pc.count = pcCount; pc.name = 'photographed-pc-sleepers'; pc.computeBoundingSphere();
      scene.add(pc); cullByDistance(ctx, pc, 700);
    }
  }
  buildLoopTracks(ctx, matBallast, matRail);
  if (route.singleTrack) buildSingleTrackExtras(ctx, matBallast, matRail, matSleeper);
  // 追加の線路が無くても、頭端駅の route.tracks の終端には車止めを作る（みさき公園〜和歌山港の和歌山港）
  else if (route.extraTracks?.length || trackLines(route).some(l => l.bumpers.length)) buildExtraTracks(ctx, matBallast, matRail, matSleeper,chairs);
  // 地面は terrain.ts
  // 架線柱・架線は catenary.ts
}

/** 待避線のバラスト・レールと分岐器（転てつ機・クロッシング・ガードレール） */
function buildLoopTracks(ctx: GameContext, matBallast: THREE.Material, matRail: THREE.Material): void {
  const { scene, track } = ctx;
  const steel = new THREE.MeshLambertMaterial({ color: 0x4a4d52 });
  const machine = new THREE.MeshLambertMaterial({ color: 0x8a8f72 });
  for (const o of loopTracks(ctx)) {
    const { z, base } = o, dir = Math.sign(o.off);
    const s0 = z.inFrom, s1 = z.outTo;
    // バラスト: 待避線の外側の法面から本線の道床まで埋める（2線の道床は一続きの路盤。枕木は別に各線ごと）
    scene.add(extrudeFn(track, s => {
      const l = o.lat(s);
      return dir < 0 ? [[l - 2.3, 0], [l - 1.4, .215], [base - 1.0, .215]] : [[base + 1.0, .215], [l + 1.4, .215], [l + 2.3, 0]];
    }, s0, s1, 2, matBallast, ballastTone));
    // レール（本線と重なる分岐部で z-fight しないよう僅かに上げる）
    for (const g of [-GAUGE, GAUGE]) {
      scene.add(extrudeFn(track, s => {
        const r = o.lat(s) + g;
        return [[r - .035, .243], [r - .035, .383], [r + .035, .383], [r + .035, .243]];
      }, s0, s1, 1, matRail, railTone));
    }
    // 分岐器の部品（入口・出口）
    const grp = new THREE.Group();
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, s: number, lat: number, y: number) => {
      const t = track.trackAt(s), mesh = new THREE.Mesh(geo, m);
      mesh.position.copy(track.at(s, lat, y)); mesh.rotation.y = -t.phi; grp.add(mesh);
    };
    const ends: [number, number, number][] = [[z.inFrom, z.inTo, 1], [z.outTo, z.outFrom, -1]];
    for (const [from, to, sgn] of ends) {
      // 転てつ機（分岐の起点、本線の外側）と動作かん
      put(new THREE.BoxGeometry(.5, .35, 1.0), machine, from + sgn * 1.5, base - dir * 1.6, .35);
      put(new THREE.BoxGeometry(1.0, .06, .08), steel, from + sgn * 1.5, base - dir * .9, .33);
      // トングレール付近の床板
      put(new THREE.BoxGeometry(1.4, .04, 6), steel, from + sgn * 3.5, base + dir * .1, .262);
      // クロッシング: 分岐線の内側レールが本線のレールと交わる位置
      let fs = to;
      for (let k = 0; k <= 200; k++) {
        const s = from + (to - from) * k / 200;
        if (Math.abs(o.lat(s) - base) >= GAUGE * 2) { fs = s; break; }
      }
      put(new THREE.BoxGeometry(.5, .08, 3.2), steel, fs, base + dir * GAUGE, .3);
      // ガードレール（反対側レールの内側）
      put(new THREE.BoxGeometry(.06, .1, 4.5), steel, fs, base - dir * (GAUGE - .12), .33);
      put(new THREE.BoxGeometry(.06, .1, 4.5), steel, fs, o.lat(fs) - dir * (GAUGE - .12), .33);
    }
    scene.add(grp); cullByDistance(ctx, grp, 700);
  }
}

/** 複線の路線の追加の線路（route.extraTracks: 複々線の線・頭端駅の番線・支線・渡り線）: バラスト・レール・枕木・車止め。
 *  他の線と重なる分岐部は枕木を省き、近い所は両線にまたがる長枕木にする。頭端駅の route.tracks の終端の車止めもここで作る */
function buildExtraTracks(ctx: GameContext, matBallast: THREE.Material, matRail: THREE.Material, matSleeper: THREE.Material,chairs: ReturnType<typeof terminalChairs>): void {
  const { scene, track, route } = ctx;
  const lines = trackLines(route), extras = lines.filter(l => l.kind === 'extra');
  const sleeperGeo = new THREE.BoxGeometry(2.0, 0.14, 0.22);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  const red = new THREE.MeshLambertMaterial({ color: 0xc8322a }), white = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
  const steel = new THREE.MeshLambertMaterial({ color: 0x4a4d52 });
  const branches = new Map<TrackLine, ReturnType<typeof surveyedBranch>>();
  for (const [index, line] of extras.entries()) {
    const id = route.extraTracks![index].id;
    if (id === 'kada' || id === 'kada-b') branches.set(line, surveyedBranch(track, line));
  }
  const wk6 = extras.find((_, i) => route.extraTracks![i].id === 'wk-6');
  for (const [index, l] of extras.entries()) {
    if (l.to - l.from < 1) continue;
    const id = route.extraTracks![index].id;
    const branch = branches.get(l);
    const axis = branch ?? track;
    const offset = (s: number) => branch ? 0 : l.lat(s);
    const others = lines.filter(o => o !== l && o.from < l.to && o.to > l.from);
    // 本線が優先。同じ分岐点から2本の追加線が出る場合は、必ず先の1本が枕木を持つ。
    // どちらも「隣の線が近い」と判定して消すと、和歌山市6番線では約67mも枕木がなくなる。
    const support = (s: number) => {
      let nearest = Infinity;
      const lat = l.lat(s);
      for (const o of others) if (s >= o.from && s < o.to) {
        const d = o.lat(s) - lat;
        if (Math.abs(d) < .3 && (o.kind !== 'extra' || extras.indexOf(o) < index)) return null;
        // 和歌山市6番線と引上線は、分岐後も1本の長枕木を共用。別々に作ると
        // 中心が同じで角度の異なる枕木同士が交差する。
        if (id === 'wk-depot-lead' && o === wk6 && Math.abs(d) < LONG_SLEEPER_MAX_GAP) return null;
        const peer = branch && branches.get(o);
        if (branch && peer) {
          // 加太線の2線は本線に斜交。2m の枕木同士が触れる5cm手前で長枕木へ切り替える。
          const separation = peer.separation(s, branch.trackAt(s));
          if (separation < 2.05) return id === 'kada' ? Math.sign(d) * separation : null;
          continue;
        }
        if (Math.abs(d) < Math.abs(nearest)) nearest = d;
      }
      if (Math.abs(nearest) >= LONG_SLEEPER_MAX_GAP) return 0;
      return branch ? nearest * Math.cos(branch.trackAt(s).phi - track.trackAt(s).phi) : nearest;
    };
    const CH = 200;
    for (let s0 = l.from; s0 < l.to; s0 += CH) {
      const s1 = Math.min(l.to, s0 + CH);
      const grp = new THREE.Group();
      grp.add(extrudeFn(axis, s => { const m = offset(s); return [[m - 2.3, 0.0], [m - 1.4, 0.215], [m + 1.4, 0.215], [m + 2.3, 0.0]]; }, s0, s1, 2, matBallast, ballastTone));
      for (const g of [-GAUGE, GAUGE])
        grp.add(extrudeFn(axis, s => { const r = offset(s) + g; return [[r - .035, .243], [r - .035, .383], [r + .035, .383], [r + .035, .243]]; }, s0, s1, 1, matRail, railTone));
      const ties = branch ? branch.ties.filter(s => s >= s0 && s < s1)
        : Array.from({ length: Math.ceil((s1 - s0) / .65) }, (_, k) => s0 + k * .65);
      const inst = new THREE.InstancedMesh(sleeperGeo, matSleeper, ties.length);
      inst.name = 'extra-sleepers:' + id;
      let i = 0;
      for (const s of ties) {
        if(chairs?.fan.here(s))continue;
        const gap = support(s);
        if (gap == null) continue;
        const t = axis.trackAt(s);
        const phi = branch ? t.phi : t.phi + Math.atan(l.lat(s + .5) - l.lat(s - .5));
        q.setFromEuler(e.set(0, -phi, 0));
        const y = gap ? .265 : .27;
        if(chairs?.inside(s))chairs.record(s,l.lat(s),phi,y+.07,gap);
        const pos = branch ? new THREE.Vector3(t.x + t.rx * gap / 2, t.y + y, t.z + t.rz * gap / 2)
          : track.at(s, l.lat(s) + gap / 2, y);
        inst.setMatrixAt(i, m4.compose(pos, q, sc.set(1 + Math.abs(gap) / 2, 1, 1)));
        const color=sleeperTone(s,sleeperColor);
        inst.setColorAt(i++,chairs?.tint(s,l.lat(s),color)??color);
      }
      inst.count = i; inst.computeBoundingSphere(); grp.add(inst);
      scene.add(grp); cullByDistance(ctx, grp, 900);
    }
  }
  // 車止め（追加の線・頭端駅の route.tracks の終端）
  for (const l of lines) for (const b of l.bumpers) {
    const inward = Math.abs(b - l.from) < Math.abs(b - l.to) ? 1 : -1, s = b + inward * 1.2, lat = l.lat(s);
    const t = (branches.get(l) ?? track).trackAt(s), grp = new THREE.Group();
    grp.name = 'track-bumper'; grp.userData.clearanceExempt = 'rail-stop';
    grp.position.copy(track.at(s, lat, 0)); grp.rotation.y = -t.phi;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .35), red); beam.position.set(0, 1.0, 0); grp.add(beam);
    for (const x of [-.6, .6]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(.4, .52, .37), white); st.position.set(x, 1.0, 0); grp.add(st);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.3, .12), steel); leg.position.set(x * 1.4, .6, inward * -.5); leg.rotation.x = inward * .5; grp.add(leg);
    }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .1), new THREE.MeshBasicMaterial({ color: 0xff3020 })); lamp.position.set(0, 1.5, -inward * .2); grp.add(lamp);
    scene.add(grp); cullByDistance(ctx, grp, 700);
  }
}

/** 単線の駅の右の線（交換・島式駅）と副線: バラスト・レール・枕木、両開き分岐器の部品、行き止まりの車止め。本線（自列車の線）は buildTrackMesh が描く */
function buildSingleTrackExtras(ctx: GameContext, matBallast: THREE.Material, matRail: THREE.Material, matSleeper: THREE.Material): void {
  const { scene, track, route } = ctx;
  const lines = trackLines(route), main = lines.find(l => l.kind === 'main')!;
  const steel = new THREE.MeshLambertMaterial({ color: 0x4a4d52 });
  const machine = new THREE.MeshLambertMaterial({ color: 0x8a8f72 });
  const red = new THREE.MeshLambertMaterial({ color: 0xc8322a }), white = new THREE.MeshLambertMaterial({ color: 0xeeeeee });
  const sleeperGeo = new THREE.BoxGeometry(2.0, 0.14, 0.22);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  /** 分かれる側の線（副線は合流先の島式の線） */
  const parentOf = (l: (typeof lines)[number]) => (s: number) => l.kind === 'bay' ? (lines.find(o => o.kind === 'passing' && s >= o.from && s <= o.to && Math.sign(o.lat(s) || 1) === Math.sign(l.lat(s))) ?? main).lat(s) : main.lat(s);
  for (const l of lines) {
    if (l.kind === 'main' || l.to - l.from < 1) continue;
    const par = parentOf(l);
    scene.add(extrudeFn(track, s => { const m = l.lat(s); return [[m - 2.3, 0.0], [m - 1.4, 0.215], [m + 1.4, 0.215], [m + 2.3, 0.0]]; }, l.from, l.to, 2, matBallast, ballastTone));
    for (const g of [-GAUGE, GAUGE])
      scene.add(extrudeFn(track, s => { const r = l.lat(s) + g; return [[r - .035, .243], [r - .035, .383], [r + .035, .383], [r + .035, .243]]; }, l.from, l.to, 1, matRail, railTone));
    // 枕木（本線と近い分岐部は両線にまたがる長い枕木）
    const n = Math.ceil((l.to - l.from) / .65), inst = new THREE.InstancedMesh(sleeperGeo, matSleeper, n + 1);
    let i = 0;
    for (let s = l.from; s < l.to && i <= n; s += .65) {
      const t = track.trackAt(s), a = l.lat(s), b = par(s), d = a - b;
      q.setFromEuler(e.set(0, -t.phi, 0));
      if (Math.abs(d) < .3) continue;
      if (Math.abs(d) < LONG_SLEEPER_MAX_GAP) { const si = i++; inst.setMatrixAt(si, m4.compose(track.at(s, b + d / 2, .265), q, sc.set((Math.abs(d) + 2) / 2, 1, 1))); inst.setColorAt(si, sleeperTone(s, sleeperColor)); }
      else { const si = i++; inst.setMatrixAt(si, m4.compose(track.at(s, a, .27), q, sc.set(1, 1, 1))); inst.setColorAt(si, sleeperTone(s, sleeperColor)); }
    }
    inst.count = i; inst.computeBoundingSphere(); scene.add(inst); cullByDistance(ctx, inst, 700);
    // 分岐器（分かれる点）: 転てつ機・床板・クロッシング
    const grp = new THREE.Group();
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, s: number, lat: number, y: number) => {
      const t = track.trackAt(s), mesh = new THREE.Mesh(geo, m);
      mesh.position.copy(track.at(s, lat, y)); mesh.rotation.y = -t.phi; grp.add(mesh);
    };
    for (const end of [l.from, l.to]) {
      if (l.bumpers.some(b => Math.abs(b - end) < 1)) continue;
      const sgn = end === l.from ? 1 : -1, b0 = par(end), dir = Math.sign(l.lat(end + sgn * 30) - par(end + sgn * 30)) || 1;
      put(new THREE.BoxGeometry(.5, .35, 1.0), machine, end + sgn * 1.5, b0 - dir * 1.6, .35);
      put(new THREE.BoxGeometry(1.0, .06, .08), steel, end + sgn * 1.5, b0 - dir * .9, .33);
      put(new THREE.BoxGeometry(1.4, .04, 6), steel, end + sgn * 3.5, b0 + dir * .1, .262);
      let fs = end + sgn * 20;
      for (let k = 0; k <= 120; k++) { const s = end + sgn * k * .5; if (Math.abs(l.lat(s) - par(s)) >= GAUGE * 2) { fs = s; break; } }
      put(new THREE.BoxGeometry(.5, .08, 3.2), steel, fs, (l.lat(fs) + par(fs)) / 2, .3);
    }
    scene.add(grp); cullByDistance(ctx, grp, 700);
  }
  // 車止め（頭端駅の線路の終端・副線の端）: 赤白の受け台と2本の支柱
  for (const l of lines) for (const b of l.bumpers) {
    const inward = Math.abs(b - l.from) < Math.abs(b - l.to) ? 1 : -1, s = b + inward * 1.2, lat = l.lat(s);
    const t = track.trackAt(s), grp = new THREE.Group();
    grp.name = 'track-bumper'; grp.userData.clearanceExempt = 'rail-stop';
    grp.position.copy(track.at(s, lat, 0)); grp.rotation.y = -t.phi;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .35), red); beam.position.set(0, 1.0, 0); grp.add(beam);
    for (const x of [-.6, .6]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(.4, .52, .37), white); st.position.set(x, 1.0, 0); grp.add(st);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.3, .12), steel); leg.position.set(x * 1.4, .6, inward * -.5); leg.rotation.x = inward * .5; grp.add(leg);
    }
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .1), new THREE.MeshBasicMaterial({ color: 0xff3020 })); lamp.position.set(0, 1.5, -inward * .2); grp.add(lamp);
    scene.add(grp); cullByDistance(ctx, grp, 700);
  }
}

