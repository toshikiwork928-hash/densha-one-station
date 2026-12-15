// 草を十字の板で一株ずつ描かない。道床の外には側溝、土、草の順でひと続きの低い路肩を張る。
import * as THREE from 'three';
import type { GameContext } from '../core/context';
import { createRng } from '../core/rng';
import { trackSpan } from '../route/service';
import { canvasTex } from './canvas-tex';
import { coastalThirdTracks } from './coastal-stations';
import { cullByDistance } from './cull';
import { onPavement } from './road-verge';
import { getTerrain, hash } from './terrain';

/** 長手方向20mのタイル。草の濃淡はテクスチャに焼き、遠方で細かい葉が点滅しないようにする。 */
function vergeMap() {
  const rnd = createRng(19173);
  const map = canvasTex(512, 96, (g, w, h) => {
    const across = g.createLinearGradient(0, 0, 0, h);
    for (const [p, color] of [
      [0, '#8e897b'], [.06, '#a4a094'], [.07, '#73756e'], [.10, '#72756f'], [.12, '#aaa89b'],
      [.16, '#99958a'], [.22, '#958d72'], [.4, '#92935f'], [.7, '#7d8857'], [.89, '#898960'], [1, '#9f9880'],
    ] as const) across.addColorStop(p, color);
    g.fillStyle = across; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 92; i++) {
      const x = rnd() * w, y = 26 + rnd() * (h - 28), r = 6 + rnd() * 29;
      for (const cx of [x - w, x, x + w]) {
        if (cx + r < 0 || cx - r > w) continue;
        const patch = g.createRadialGradient(cx, y, 0, cx, y, r);
        patch.addColorStop(0, i % 2 ? '#526d38a8' : '#c5ae6fa6'); patch.addColorStop(1, '#9b965400');
        g.fillStyle = patch; g.fillRect(cx - r, Math.max(16, y - r), 2 * r, 2 * r);
      }
    }
    for (let i = 0; i < 8800; i++) {
      const x = rnd() * w, y = rnd() * h, blade = y > 22;
      g.strokeStyle = blade ? (i % 2 ? '#d1c78259' : '#455d394b') : (i % 2 ? '#ffffff25' : '#30291d25');
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 4, y - (blade ? 1 + rnd() * 5 : .9)); g.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

type Row = { s: number; edge: number; y: number };
class VergeStrip {
  pos: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  color: number[] = [];
}

export function buildPilotGrass(ctx: GameContext, root: THREE.Group) {
  const { route, track } = ctx, terrain = getTerrain(ctx);
  const thirds = route.stations.flatMap(st => coastalThirdTracks(route, st));
  const strips = new Map<number, VergeStrip>();
  const step = 3;
  for (const side of [-1, 1]) {
    // 高架・ホーム・踏切・分岐・水路の前で切る。直線と曲線を同じ断面でつなぎ、左右の草丈はずらす。
    const row = (s: number): Row | undefined => {
      if (terrain.structureAt(s, 3) || terrain.nearStation(s, 7) || terrain.nearCrossing(s, 2.5)) return;
      if (route.stations.some(st => st.platformOpp && s >= st.platform.from + st.platformOpp - 7 &&
          s <= st.platform.to + st.platformOpp + 7) || thirds.some(t => s >= t.from - 6 && s <= t.to + 6)) return;
      const edge = trackSpan(route, s, 30)[side < 0 ? 0 : 1], lat = edge + side * 3;
      const y = terrain.trackY(s);
      if (Math.abs(y - terrain.groundY(s)) > .04 || terrain.riverNear(s, lat, 2) ||
          Math.abs(y - terrain.terrainY(s, lat)) > .04 || terrain.cutDepth(s, lat) > 0) return;
      if (route.reserved?.some(z => s > z.from - step && s < z.to + step && lat > z.lat0 - 1 && lat < z.lat1 + 1)) return;
      if (onPavement(ctx, track.at(s, lat, 0), 1.24)) return;
      return { s, edge, y };
    };
    const run: Row[] = [];
    const flush = () => {
      // 端を地面に戻す。短い隙間に小片だけ残さない。
      if (run.length >= 4) {
        let last: VergeStrip | undefined;
        for (let i = 0; i < run.length; i++) {
          const { s, edge, y } = run[i], t = track.trackAt(s);
          const fade = Math.min(1, Math.min(i, run.length - i - 1) / 2);
          const phase = s + side * 63;
          const spread = .5 + .23 * Math.sin(phase / 18) + .17 * Math.cos(phase / 6) + .1 * Math.sin(phase / 3);
          const h = .035 + spread * .10 + hash(s, side) * .04;
          const k = Math.floor(s / 180);
          let part = strips.get(k);
          if (!part) strips.set(k, part = new VergeStrip());
          const cols = [[2.24, .008, 0], [2.54, .022, .17], [2.78 + spread * .19, .035, .36],
            [3.02 + spread * .28, h, .69], [3.43 + spread * .36, -.008, 1]];
          const emit = (strip: VergeStrip, join: boolean) => {
            const first = strip.pos.length / 3;
            cols.forEach(([d, dy, v], j) => {
              const l = edge + side * d;
              strip.pos.push(t.x + t.rx * l, y + dy * fade, t.z + t.rz * l);
              strip.uv.push(phase / 20, 1 - v);
              const green = v < .2 || v === 1 ? .45 : spread * fade;
              strip.color.push(1.16 - green * .48, .92 + green * .12, .92 + green * .08);
              if (join && j > 0) {
                const a = first + j - 1 - cols.length, b = a + 1, c = first + j - 1, d = c + 1;
                if (side > 0) strip.idx.push(a, b, c, c, b, d);
                else strip.idx.push(a, c, b, c, d, b);
              }
            });
          };
          // チャンクをまたぐ断面だけ両方に入れ、カリング境界で途切れさせない。
          if (last && last !== part) emit(last, true);
          if (i + 1 < run.length || last === part) emit(part, last === part);
          last = part;
        }
      }
      run.length = 0;
    };
    for (let s = route.extent.from; s <= route.extent.to; s += step) {
      const next = row(s), prev = run.at(-1);
      if (!next || prev && Math.abs(next.edge - prev.edge) > .18) flush();
      if (next) run.push(next);
    }
    flush();
  }
  if (!strips.size) return;
  const mat = new THREE.MeshLambertMaterial({ map: vergeMap(), vertexColors: true });
  for (const strip of strips.values()) {
    if (!strip.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(strip.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(strip.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(strip.color, 3));
    g.setIndex(strip.idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'verge';
    root.add(mesh); cullByDistance(ctx, mesh, 220);
  }
}
