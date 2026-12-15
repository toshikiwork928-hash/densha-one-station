import type { GameContext } from '../core/context';
import { M, P, type ChunkedBatch } from './batch';
import { getTerrain } from './terrain';
import { reserveRoad } from './road-verge';
import { bridgeReplacesHighway } from './airport-link-roads';
import type { buildRoadCollisionIndex } from './road-collision';
import { bridgeForks, type Highway } from './viaduct-graph';
import { deckSections, fitParallelDecks, forkSections, sweepDeck, type Section } from './viaduct-profile';
import { viaductClearance } from './viaduct-clearance';

type Limits = {
  ground(s: number): number;
  gap(s: number, l: number): number;
  nearLine(s0: number, s1: number, l0: number, l1: number): boolean;
  inReserved(s0: number, s1: number, l0: number, l1: number): boolean;
  underNear(s: number, l: number, m: number): boolean;
  streets: ReturnType<typeof buildRoadCollisionIndex>;
};

/** 桁の高さと範囲を先に確定し、下道・線路を外して橋脚を置いた後、家屋の配置側へ空間を渡す。 */
export function buildViaducts(ctx: GameContext, rows: Highway[], chunks: ChunkedBatch, limits: Limits) {
  const { track, route } = ctx, T = getTerrain(ctx), bridge = route.airportBridge;
  const { ground, gap, nearLine, inReserved, underNear, streets } = limits;
  const occupancy = viaductClearance(track, T), { rest: highways, forks } = bridgeForks(rows);
  const S0 = route.extent.from - 60, S1 = route.extent.to + 60;
  const supports: { a: Section; b: Section; length: number; start: boolean }[] = [];
  const span = (a: Section, b: Section, d: number, start: boolean) => {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    if (length < .05 || a.s < S0 || a.s > S1) return d;
    const batch = chunks.at(a.s);
    batch.parent = null;
    sweepDeck(batch, a, b, d, length);
    const radius = Math.max(a.radius, b.radius);
    reserveRoad(ctx, [a, b], radius * 2);
    const nx = dz / length, nz = -dx / length;
    const corner = Math.max(...[a, b].map(p => p.radius * Math.abs(p.nx * nz - p.nz * nx)));
    occupancy.add({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx, nz, rw: radius + .12,
      rl: length / 2 + corner + .1, bottom: Math.min(a.y, b.y) - 1.9, top: Math.max(a.y, b.y) + 1 });
    supports.push({ a, b, length, start });
    return d + length;
  };
  for (const fork of forks) {
    let distance = 0;
    const paths = forkSections(fork, track, ground, s => T.trackY(s) - ground(s) + 10);
    paths.forEach((path, k) => {
      if (k >= 2) distance = 0;
      for (let i = 1; i < path.length; i++) distance = span(path[i - 1], path[i], distance, i === 1 && k !== 1);
    });
  }
  // 同じ高さで並走する車道だけ桁を共有する。接続点で前後に続く道路や、上下に交差する道路は別の桁を持つ。
  const parallelDeck = (pts: number[], s: number, l: number, h: number, ds: number, dl: number) => {
    for (let i = 3; i < pts.length; i += 3) {
      const x = pts[i - 3], y = pts[i - 2], dx = pts[i] - x, dy = pts[i + 1] - y, len2 = dx * dx + dy * dy;
      if (!len2 || Math.abs(ds * dx + dl * dy) < .96 * Math.hypot(ds, dl) * Math.sqrt(len2)) continue;
      const u = ((s - x) * dx + (l - y) * dy) / len2;
      if (u < 0 || u > 1 || Math.abs(h - (pts[i - 1] + (pts[i + 2] - pts[i - 1]) * u)) > 1.5) continue;
      if (Math.hypot(s - x - u * dx, l - y - u * dy) < 12) return true;
    }
    return false;
  };
  const profiles: { path: Section[]; draw(): void }[] = [];
  const rinku = bridge && route.stations.find(st => st.name === 'りんくうタウン');
  const buildHighway = (w: number, pts: number[], k: number) => {
    const n = pts.length / 3;
    const P3: { s: number; l: number; h: number }[] = [];
    for (let i = 0; i < n; i++) P3.push({ s: pts[i * 3], l: pts[i * 3 + 1], h: pts[i * 3 + 2] });
    // 細かく分ける（線路の曲がりに沿わせる）
    const Q: { s: number; l: number; h: number; skip?: boolean; merged?: boolean; wide?: boolean }[] = [];
    for (let i = 0; i + 1 < P3.length; i++) {
      const a = P3[i], c = P3[i + 1], m = Math.max(1, Math.ceil(Math.hypot(c.s - a.s, c.l - a.l) / 10));
      for (let k = i ? 1 : 0; k <= m; k++) Q.push({ s: a.s + (c.s - a.s) * k / m, l: a.l + (c.l - a.l) * k / m, h: a.h + (c.h - a.h) * k / m });
    }
    // 元データの高さで照合する。架線を避ける補正後は別の層も同じ高さになる。
    if (highways[k][2] !== 1) for (let i = 0; i + 1 < Q.length; i++) {
      const a = Q[i], c = Q[i + 1];
      for (let j = 0; j < highways.length; j++) {
        if (j === k || highways[j][2] === 1 || highways[j][0] !== w || !parallelDeck(highways[j][1] as number[], (a.s + c.s) / 2, (a.l + c.l) / 2, (a.h + c.h) / 2, c.s - a.s, c.l - a.l)) continue;
        if (j < k) a.merged = true; else a.wide = true;
      }
    }
    // 線路の上・近くは架線の上を越える高さへ上げ、前後は 6% の勾配でならす。地上へ下りるランプが線路に近い所は描かない
    const sc = (q: number) => Math.max(route.extent.from, Math.min(route.extent.to, q));
    // りんくうタウンの横断通路は3階ホームの下を通る。一般の跨線道路とは上下関係が逆になる。
    const underRinku = rinku && P3.some((a,i) => {
      const b = P3[i + 1];
      return b && a.s > rinku.platform.from && a.s < rinku.platform.to
        && (a.l - 2) * (b.l - 2) <= 0 && Math.abs(b.l - a.l) > Math.abs(b.s - a.s);
    });
    for (const q of Q) {
      if (underRinku) {
        q.h = Math.min(q.h, Math.max(0, T.trackY(sc(q.s)) - ground(q.s) - 4.8));
        continue;
      }
      if (gap(q.s, q.l) > w / 2 + 15 && !nearLine(q.s - w / 2 - 6, q.s + w / 2 + 6, q.l - w / 2 - 6, q.l + w / 2 + 6)) continue;
      if (q.h < 4) { q.skip = true; continue; }
      q.h = Math.max(q.h, T.trackY(sc(q.s)) - ground(q.s) + 10);
    }
    const dist = (a: { s: number; l: number }, b: { s: number; l: number }) => Math.hypot(a.s - b.s, a.l - b.l);
    for (let i = 1; i < Q.length; i++) if (Q[i].h > 4) Q[i].h = Math.max(Q[i].h, Q[i - 1].h - .06 * dist(Q[i], Q[i - 1]));
    for (let i = Q.length - 2; i >= 0; i--) if (Q[i].h > 4) Q[i].h = Math.max(Q[i].h, Q[i + 1].h - .06 * dist(Q[i], Q[i + 1]));
    const profile = deckSections(track, ground, Q, w);
    const wide = Math.max(w, 16.5) / 2;
    for (let i = 0; i < Q.length - 1; i++) if (Q[i].wide) profile[i].radius = profile[i + 1].radius = wide;
    const draw = () => {
      let distance = 0;
      for (let i = 0; i + 1 < Q.length; i++) {
        const a = Q[i], c = Q[i + 1];
        if (a.skip || c.skip || a.merged) continue;
        // 関空連絡橋の道路桁は専用景観と重なるため、OSM の同区間だけ省く。
        if (bridge && bridgeReplacesHighway(bridge, (a.s + c.s) / 2, (a.l + c.l) / 2, w)) continue;
        distance = span(profile[i], profile[i + 1], distance, distance === 0);
      }
    };
    if (highways[k][2] === 1) profiles.push({ path: profile, draw });
    else draw();
  };
  highways.forEach((hw, k) => buildHighway(hw[0] as number, hw[1] as number[], k));
  fitParallelDecks(profiles.map(p => p.path));
  for (const p of profiles) p.draw();

  // 支点を固定ピッチで強行しない。2.5m ごとに候補を探し、交差する下道・線路と
  // 他の桁を避ける。本線から離れた分流路は実際の支点から s/lat に逆投影する。
  let elapsed = 0;
  for (const { a, b, length, start } of supports) {
    if (start) elapsed = 25;
    const steps = Math.ceil(length / 2.5), nx = (b.z - a.z) / length, nz = (a.x - b.x) / length;
    for (let i = 0; i < steps; i++, elapsed += length / steps) {
      if (elapsed < 26) continue;
      const u = i / steps, y = a.y + (b.y - a.y) * u;
      if (y - ground(a.s) < 3.55) continue;
      const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
      let s = a.s + (b.s - a.s) * u;
      for (let j = 0; j < 2; j++) {
        const p = track.trackAt(s);
        s += (x - p.x) * p.rz - (z - p.z) * p.rx;
      }
      const p = track.trackAt(s), l = (x - p.x) * p.rx + (z - p.z) * p.rz;
      const rx = (a.radius + (b.radius - a.radius) * u) * .82;
      if (gap(s, l) < 4.5 + rx || nearLine(s - 2, s + 2, l - 2, l + 2) || inReserved(s - 2, s + 2, l - 2, l + 2)) continue;
      if (underNear(s, l, 2) || streets.intersectsBuilding(s, l, 4, 4, 0)) continue;
      const bottom = T.terrainY(Math.max(S0 + 60, Math.min(S1 - 60, s)), l);
      if (y - bottom < 3.4) continue;
      const column = { x, z, nx, nz, rw: 1.25, rl: 1.25, bottom, top: y - 1.8 };
      const cap = { x, z, nx, nz, rw: rx, rl: 1.3, bottom: y - 3, top: y - 1.8 };
      if (occupancy.hits({ ...column, top: y - 3.1 }) || occupancy.hits({ ...cap, top: y - 2.8 })) continue;
      if (y - ground(s) < 7.6 && streets.intersectsBuilding(s, l, 2 * rx, 3.2, Math.atan2(nx, -nz) - p.phi)) continue;
      occupancy.add(column);
      occupancy.add(cap);
      const batch = chunks.at(s), yaw = Math.atan2(-nz, nx);
      batch.parent = null;
      batch.add('body', P.boxB, M(x, bottom, z, yaw, 2.4, y - 1.8 - bottom, 2.4), 0xaeada5);
      batch.add('body', P.box, M(x, y - 2.4, z, yaw, rx * 2, 1.2, 2.6), 0xaeada5);
      elapsed = 0;
    }
  }
  return occupancy;
}
