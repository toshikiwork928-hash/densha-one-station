import type { Track } from '../route/track';
import type { GeoBatch } from './batch';
import type { BridgeFork, Grade } from './viaduct-graph';

export interface Section extends Grade {
  x: number; z: number; y: number; nx: number; nz: number;
  radius: number;
  loop?: 1|2|3; // same-direction lanes at Imamiya-Ebisu
  joined?: boolean;
  omit?: boolean;
  open?: number; // ramp opening, zero opens both edges
  twoLanes?: boolean;
  groundJoin?: boolean;
  shoulder?: number; // 合流部の付加車線を除いた本線の半幅
}
type Ground = (s: number) => number;
const ease = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

/** 各節点で両方の区間に共通の断面を作る。桁・高欄・舗装・白線が同一の角を通る。 */
export function deckSections(track: Track, ground: Ground, points: Grade[], width: number): Section[] {
  const path = points.map(p => track.at(p.s, p.l, 0));
  return points.map((q, i) => {
    const { x, z } = path[i];
    const a = path[Math.max(0, i - 1)], b = path[Math.min(i + 1, path.length - 1)];
    const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { ...q, x, z, y: ground(q.s) + q.h, nx: (b.z - a.z) / length, nz: (a.x - b.x) / length, radius: width / 2, twoLanes: width >= 9 };
  });
}

/** 線路を横断する上下線の中間を本線の中心とする。左右同時に幅を増やした後、
 * 分流断面から先だけを別桁とし、同じ高さで二重に舗装する部分を作らない。 */
export function forkSections(fork: BridgeFork, track: Track, ground: Ground, wire: Ground) {
  const { main, sides, direction, width, rampWidth } = fork;
  const origin = (sides[0][0].l + sides[1][0].l) / 2;
  const along = (q: Grade) => (q.l - origin) * direction;
  const last = (path: Grade[]) => along(path[path.length - 1]);
  const read = (path: Grade[], t: number) => {
    let i = 1;
    while (i < path.length - 1 && along(path[i]) < t) i++;
    const a = path[i - 1], b = path[i];
    const f = Math.max(0, Math.min(1, (t - along(a)) / (along(b) - along(a))));
    return { s: a.s + (b.s - a.s) * f, h: a.h + (b.h - a.h) * f };
  };
  const start = Math.min(...main.map(path => along(path[0]))), end = Math.max(...main.map(last));
  const exit = (last(sides[0]) + last(sides[1])) / 2;
  // 最初の共通点から、上下線とも側道1車線分の幅を確保できる地点まで。
  let forkAt = 30;
  while (forkAt < Math.min(exit / 3, 64) && Math.abs(read(sides[1], forkAt).s - read(sides[0], forkAt).s) < width + rampWidth) forkAt += 3;
  const knots = [start, 0, forkAt, exit, end], distances: number[] = [start];
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i-1], length = knots[i] - a, n = Math.ceil(length / 7.5);
    for (let j = 1; j <= n; j++) distances.push(a + length * j / n);
  }
  const center = (t: number) => (read(main[0], t).s + read(main[1], t).s) / 2;
  const grade = distances.map(t => {
    const s = (center(t - 9) + center(t) * 2 + center(t + 9)) / 4;
    const h = Math.max((read(main[0], t).h + read(main[1], t).h) / 2, wire(s) - Math.max(0, Math.abs(t) - 28) * .06);
    return { s, h: Math.max(.055, h), l: origin + t * direction };
  });
  const thru = deckSections(track, ground, grade, width);
  for (const q of thru) q.joined = true;
  for (let i = 0; i < thru.length; i++) {
    const t = distances[i];
    if (t <= 0 || t > forkAt) continue;
    thru[i].shoulder = width / 2;
    thru[i].radius += rampWidth * ease(t / forkAt);
  }
  const split = distances.indexOf(forkAt);
  // 本線側は分流点で共通断面をちょうど二分する。ここから脇道だけが下り勾配に移る。
  const branches = sides.map((way, side) => {
    const sign = side ? 1 : -1, start = thru[split], nodes: Section[] = [];
    for (let i = split; i < thru.length && distances[i] <= exit; i++) {
      const q = thru[i], t = distances[i], ramp = read(way, t);
      const pos = track.at(ramp.s, q.l, 0);
      const nominal = sign * ((pos.x - q.x) * q.nx + (pos.z - q.z) * q.nz);
      const base = (width + rampWidth) / 2;
      const offset = sign * (base + ease((t - forkAt) / 35) * Math.max(.7, nominal - base));
      const u = (t - forkAt) / (exit - forkAt);
      const h = start.h + (.055 - start.h) * u;
      const s = q.s + (ramp.s - q.s) * Math.min(1, base / Math.max(1, nominal) + u);
      nodes.push({ s, l: q.l, h, y: ground(s) + h, x: q.x + q.nx * offset, z: q.z + q.nz * offset,
        nx: q.nx, nz: q.nz, radius: rampWidth / 2, joined: true });
    }
    return nodes;
  });
  return [thru.slice(0, split + 1), [{ ...thru[split], radius: width / 2, shoulder: undefined }, ...thru.slice(split + 1)], ...branches];
}

type Vertex = [number, number, number];
const edge = (q: Section, d: number, y: number): Vertex => [q.x + q.nx * d, q.y + y, q.z + q.nz * d];
const quad = (out: number[], a: Vertex, b: Vertex, c: Vertex, d: Vertex) => out.push(...a, ...b, ...c, ...c, ...b, ...d);

/** 断面の外周に沿って面を張る。箱を区間ごとに重ねないので、湾曲部にも横縞や穴が出ない。 */
export function sweepDeck(batch: GeoBatch, a: Section, b: Section, distance: number, length: number) {
  const deck: number[] = [], curb: number[] = [], surface: number[] = [], paint: number[] = [];
  const screen:number[]=[], trim:number[]=[];
  const green=a.loop===3&&b.loop===3;
  const band = (out: number[], u: number, v: number, y: number, u2: number, v2: number, y2: number) =>
    quad(out, edge(a, u, y), edge(b, v, y), edge(a, u2, y2), edge(b, v2, y2));
  const r = a.radius, t = b.radius, ma = a.groundJoin ? 0 : .36, mb = b.groundJoin ? 0 : .36;
  band(deck, r, t, -1.8, -r, -t, -1.8);
  for (const side of [-1, 1]) {
    const x = r * side, z = t * side, u = (r - ma) * side, v = (t - mb) * side;
    // 取付部は舗装にすりつける。地上に達した末端だけ高欄を低くし、壁の切断面を残さない。
    const ha = a.groundJoin || a.open===0 || a.open===side ? .06 : .06 + .86 * ease((a.h - .055) / 1.15);
    const hb = b.groundJoin || b.open===0 || b.open===side ? .06 : .06 + .86 * ease((b.h - .055) / 1.15);
    if(green){
      // Section through the mint acoustic wall. Keep its inside face on
      // the coping and share the same joint at both ends of every curve.
      const v0=(r-.11)*side,v1=(t-.11)*side;
      const v2=(r-.25)*side,v3=(t-.25)*side;
      const panel=(array:number[],h:number,H:number)=>{
        band(array,v0,v1,side<0?h:H,v0,v1,side<0?H:h);
        band(array,v2,v3,side<0?H:h,v2,v3,side<0?h:H);
      };
      panel(screen,.919,1.32);panel(trim,1.32,1.38);
      panel(screen,1.38,1.82);panel(trim,1.82,1.88);
      panel(screen,1.88,2.33);panel(trim,2.33,2.39);
      band(trim,side<0?v0:v2,side<0?v1:v3,2.39,side<0?v2:v0,side<0?v3:v1,2.39);
      // Folded flanges project outside the web, below the parapet.
      for(const h of [-1.78,-.25]){
        const w=x+.11*side,d=z+.11*side;
        band(trim,w,d,side<0?h:h+.095,w,d,side<0?h+.095:h);
        band(trim,side<0?w:x,side<0?d:z,h+.095,side<0?x:w,side<0?z:d,h+.095);
        band(trim,side<0?x:w,side<0?z:d,h,side<0?w:x,side<0?d:z,h);
      }
    }
    if (side < 0) {
      band(deck, x, z, -1.8, x, z, -.12);
      quad(curb, edge(a, x, -.12), edge(b, z, -.12), edge(a, x, ha), edge(b, z, hb));
      quad(curb, edge(a, x, ha), edge(b, z, hb), edge(a, u, ha), edge(b, v, hb));
      quad(curb, edge(a, u, ha), edge(b, v, hb), edge(a, u, .06), edge(b, v, .06));
    } else {
      quad(curb, edge(a, u, .06), edge(b, v, .06), edge(a, u, ha), edge(b, v, hb));
      quad(curb, edge(a, u, ha), edge(b, v, hb), edge(a, x, ha), edge(b, z, hb));
      quad(curb, edge(a, x, ha), edge(b, z, hb), edge(a, x, -.12), edge(b, z, -.12));
      band(deck, x, z, -.12, x, z, -1.8);
    }
  }
  const flank = (ra: number, rb: number) => band(paint, ra - .105, rb - .105, .06, ra + .105, rb + .105, .06);
  const near = a.joined || Math.min(Math.abs(a.l), Math.abs(b.l)) < 215;
  if (near) {
    band(surface, -r + ma, -t + mb, .06, -r + .62, -t + .62, .06);
    flank(-r + .725, -t + .725);
    band(surface, -r + .83, -t + .83, .06, r - .83, t - .83, .06);
    flank(r - .725, t - .725);
    band(surface, r - .62, t - .62, .06, r - ma, t - mb, .06);
    // 5m 線・5m 空白。ポリラインの細分数と関係なく道なりの距離で割り付ける。
    const dashed = (x: number, z: number) => {
      const vertex = (u: number, d: number): Vertex => {
        const p = edge(a, x + d, .086), q = edge(b, z + d, .086);
        return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
      };
      for (let k = -distance % 10; k < length; k += 10) {
        const lo = Math.max(k, 0) / length, hi = Math.min(k + 5, length) / length;
        if (hi > lo) quad(paint, vertex(lo, -.08), vertex(hi, -.08), vertex(lo, .08), vertex(hi, .08));
      }
    };
    const mainA = a.shoulder ?? r, mainB = b.shoulder ?? t;
    if (green) {
      for (const side of [-1,1]) dashed(side*(r-.81)/3,side*(t-.81)/3);
    } else if (Math.min(mainA, mainB) >= 7.5) {
      for (const side of [-1, 1]) {
        dashed(side * mainA * .49, side * mainB * .49);
        if (r - mainA > 1 && t - mainB > 1) dashed(side * (mainA - .6), side * (mainB - .6));
      }
      band(paint, -.13, -.13, .092, .13, .13, .092);
    } else if (a.twoLanes && b.twoLanes) dashed(0, 0);
  } else band(surface, -r + ma, -t + mb, .06, r - ma, t - mb, .06);
  batch.addTris('body', deck, green?0x7c9e8a:0x9fa09a);
  if(green){
    batch.addTris('body',screen,0xc7d6cd);
    batch.addTris('body',trim,0x83948b);
  }
  batch.addTris('body', surface, 0x505357);
  batch.addTris('body', curb, 0xb4b5ae);
  if (paint.length) batch.addTris('body', paint, 0xd4d1c5);
}

/** 別桁のまま並走する区間で、同じ高さにある桁に張り出す路肩だけを狭める。
 * 中心線・高さは変えず、同じ断面に舗装と高欄を当てるので白線が桁の外に残らない。 */
export function fitParallelDecks(paths: Section[][]) {
  const widths = paths.map(line => line.map(q => q.radius));
  for (const [k, line] of paths.entries()) for (const [i, q] of line.entries()) {
    const nominal = widths[k][i];
    let limit = nominal;
    for (const [j, other] of paths.entries()) {
      if (j === k) continue;
      for (let a = 0; a + 1 < other.length; a++) {
        const p = other[a], r = other[a + 1], dx = r.x - p.x, dz = r.z - p.z;
        const x = p.x - q.x, z = p.z - q.z, d = q.nx * dz - q.nz * dx;
        if (Math.abs(d) < .92 * Math.hypot(dx, dz) || Math.abs(d) < 1e-6) continue;
        const f = (q.nz * x - q.nx * z) / d;
        if (f < 0 || f > 1) continue;
        const height = Math.abs(p.y + (r.y - p.y) * f - q.y);
        // 1.8m の床版＋0.92m の高欄。上下に離れた取付部はそのまま重ねる。
        const clearance = 1 - ease((height - 2.72) / .6);
        if (!clearance) continue;
        const spacing = Math.abs((x * dz - z * dx) / d);
        const to = Math.max(1.65, (spacing - .22) * nominal / (nominal + widths[j][a]));
        limit = Math.min(limit, nominal - Math.max(0, nominal - to) * clearance);
      }
    }
    q.radius = limit;
  }
}
