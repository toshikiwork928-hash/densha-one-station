// 地図の道路と、地図がない区間の生活道路で共用する断面。単位は m。
import type { Vector3 } from 'three';
import type { GeoBatch } from './batch';
import type { Opening } from './street-network';

export const STREET = 0x666764;
const AVENUE = 0x606265, PATH = 0x818078, DRAIN = 0x888780, EDGE = 0xcac9bd;
export const CROSSING_END = 8.5;

/** 通しコースの継ぎ目。駅中心をまたぐ線分は両側の「最後の頂点」でなく境界で切る。 */
export function clippedStreets(pts: number[], lo: number, hi: number, mapS: (s: number) => number, mapL: (l: number) => number) {
  const out: number[][] = [];
  let path: number[] = [];
  for (let i = 2; i < pts.length; i += 2) {
    const a = pts[i - 2], b = pts[i], l = pts[i - 1], m = pts[i + 1];
    if (Math.max(a, b) < lo || Math.min(a, b) > hi) { path = []; continue; }
    const x = Math.max(lo, Math.min(hi, a)), y = Math.max(lo, Math.min(hi, b));
    if (a !== b && x === y) { path = []; continue; }
    if (a === b && l === m) continue;
    if (!path.length || x !== a) {
      path = [mapS(x), mapL(x === a ? l : l + (m - l) * (x - a) / (b - a))];
      out.push(path);
    }
    path.push(mapS(y), mapL(y === b ? m : l + (m - l) * (y - a) / (b - a)));
    if (y !== b) path = [];
  }
  return out;
}

/** 踏切幅から沿道の幅へ。停止線・待機車両の下では道の向きを直角に保つ。 */
export function joinCrossing(pc: number[], head: boolean, s: number, edge: number, side: -1 | 1) {
  const start = head ? 0 : pc.length - 2, step = head ? 2 : -2;
  const transition = Math.min(36, 20 + Math.abs(pc[start] - s));
  let previous = -1;
  // もとの折れ線を残し、踏切に近い部分だけ横ずれを滑らかに吸収する。
  for (let i = start; i >= 0 && i < pc.length; i += step) {
    const x = (pc[i + 1] - edge) * side - CROSSING_END;
    // 線路と平行な枝道や折り返した先の街路まで引き寄せない。
    if (x >= transition || x < 0 || x <= previous) break;
    previous = x;
    const u = Math.max(0, (x - 8) / (transition - 8));
    pc[i] = s + (pc[i] - s) * u * u * (3 - 2 * u);
  }
  const l = edge + side * CROSSING_END;
  if (head) pc.unshift(s, l); else pc.push(s, l);
}

type Point = [number, number, number];

/**
 * 中心線・路肩・外側線を同じ継ぎ目でつなぐ。端に円盤を置かず、折れ角の二等分線で
 * 隣り合う区間が断面を共有する。交差点では左右の側溝を舗装よりわずかに下げ、
 * 交差する側の舗装を優先。近景以外は帯1本。すべて既存の舗装バッチに積む。
 */
export function paveRoad(
  batch: GeoBatch, path: Vector3[], sl: [number, number][], width: number, cls: number,
  edgeSlope: (i: number, nx: number, nz: number) => number, startWidth = width, endWidth = width, openings?: Opening[], bevel = false,
  joinBands = false,
) {
  let envelope = Math.max(width, startWidth, endWidth);
  if (path.length < 2) return envelope;
  const detailed = cls !== 4 && sl.some(([, l]) => Math.abs(l) < 90);
  const striped = detailed && cls <= 2 && Math.min(width, startWidth, endWidth) >= 7;
  const half = width / 2, color = cls === 4 ? PATH : cls <= 2 ? AVENUE : STREET;
  const surface: number[] = [], drains: number[] = [], paint: number[] = [];
  const bands = !detailed ? [surface] : striped ? [drains, surface, paint, surface, paint, surface, drains] : [drains, surface, drains];
  const turn = (i: number) => {
    const a = path[i], b = path[i+1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    return { x: dx / (len || 1), z: dz / (len || 1), len };
  };
  const triangle = (target: number[], a: Point, b: Point, c: Point) => {
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (up > 1e-7) target.push(...a, ...b, ...c);
    else if (up < -1e-7) target.push(...a, ...c, ...b);
  };
  const taper = (a: Vector3, b: Vector3, w: number) =>
    w === width ? 0 : (w - width) * .5 * Math.max(0, 1 - a.distanceTo(b) / 12);
  let prev: Point[] | undefined, along = 0;
  const strip = (a: Point[], b: Point[], left: boolean, right: boolean) => {
    const n = bands.length, mid = Math.floor(n / 2);
    const at = (p: Point[], j: number): Point => (left && j === 0 || right && j === n)
      ? [p[j][0], p[j][1] + .046, p[j][2]] : p[j];
    for (let k = 0; k < n; k++) {
      // 交差面は側溝の落ち込みも埋め、舗装と同じ高さ・同じ頂点色でつなぐ。
      // 開口部で白線・側溝の中間頂点も合わせると、大きいワールド座標を
      // Float32 に丸めた時にも、隣の行との間に細い地割れが出ない。
      const fill = left && k < mid || right && k > mid;
      if (!joinBands && fill) continue;
      const lo = !joinBands && left && k === mid ? 0 : k, hi = !joinBands && right && k === mid ? n : k + 1;
      const A = at(a, lo), B = at(b, lo), C = at(a, hi), D = at(b, hi);
      const target = fill ? surface : bands[k];
      triangle(target, A, B, C);
      triangle(target, C, B, D);
    }
  };
  let incoming = turn(0);
  for (let i = 0; i < path.length; i++) {
    const p = path[i], next = i + 1 < path.length ? turn(i) : incoming;
    if (next.len < .01 && i + 1 < path.length) continue;
    if (!prev) incoming = next;
    const radius = half + taper(p, path[0], startWidth) + taper(p, path[path.length-1], endWidth);
    // 極端に鋭い角や短い区間では延長しすぎて隣の区間を裏返さないよう張り出しを制限する。
    const dx = incoming.x + next.x, dz = incoming.z + next.z, length = Math.hypot(dx, dz);
    const tx = length > .01 ? dx / length : next.x, tz = length > .01 ? dz / length : next.z;
    const cos = Math.max(.01, length / 2), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const scale = Math.max(1, Math.min(1 / cos, 1.25, .47 * Math.min(incoming.len, next.len) / Math.max(radius * sin, 1e-8)));
    // 木の除外範囲には曲がり角の外側に延びる路肩まで含める。
    envelope = Math.max(envelope, 2 * radius * scale);
    const nx = -tz * scale, nz = tx * scale, tilt = edgeSlope(i, nx, nz);
    const point = (d: number, dy = 0): Point => [p.x + nx * d, p.y + tilt * d + dy, p.z + nz * d];
    const gutter = striped ? .3 : .22;
    // At a near U-turn a single bisector collapses the entire road onto
    // its centre line. Use separate incoming and outgoing cross sections.
    const split=bevel&&cos<.76;
    const row = !detailed ? [point(-radius), point(radius)] : [
      point(-radius, -.046), point(-radius + gutter),
      ...(striped ? [point(-radius + .49), point(-radius + .63), point(radius - .63), point(radius - .49)] : []),
      point(radius - gutter), point(radius, -.046),
    ];
    const normalRow=(dir:typeof incoming)=>row.map(([x,y,z]):Point=>{
      const d=((x-p.x)*nx+(z-p.z)*nz)/(scale*scale);
      return [p.x-dir.z*d,y,p.z+dir.x*d];
    });
    const exit=split?normalRow(next):row;
    if(split){
      const entry=normalRow(incoming);
      for(const j of [0,row.length-1])triangle(surface,entry[j],[p.x,p.y,p.z],exit[j]);
      row.splice(0,row.length,...entry);
    }
    if (prev) {
      const end = along + Math.hypot(sl[i][0] - sl[i-1][0], sl[i][1] - sl[i-1][1]);
      const holes = detailed && openings?.filter(h => h.to > along && h.from < end);
      if (!holes || !holes.length) strip(prev, row, false, false);
      else {
        const cuts = holes.flatMap(h => [h.from, h.to]).filter(d => d > along && d < end).sort((a,b) => a-b);
        let from = along, a = prev;
        for (const to of [...cuts, end]) {
          if (to <= from) continue;
          const t = (to - along) / (end - along);
          const b = to === end ? row : prev.map((p,k) => p.map((v,j) => v + (row[k][j] - v) * t) as Point);
          const d = (from + to) / 2;
          const open = (side: number) => holes.some(h => h.side === side && h.from <= d && h.to >= d);
          strip(a, b, open(-1), open(1));
          from = to; a = b;
        }
      }
      along = end;
    }
    prev = exit; incoming = next;
  }
  if (surface.length) batch.addTris('road', surface, color);
  if (drains.length) batch.addTris('road', drains, DRAIN);
  if (paint.length) batch.addTris('road', paint, EDGE);
  return envelope;
}
