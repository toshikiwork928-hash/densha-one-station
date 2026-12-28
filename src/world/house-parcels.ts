import {midRange} from './field/senshu-mid';
import { minatoFrame } from './field/minato-spans';
// 地籍ではなく、描画した建物と生活道路から推定した敷地。走行中は再計算しない。
// 近い隣棟との隙間を二分し、舗装の縁でも切る。塀や進入路は接道した辺にだけ作る。
import { Color } from 'three';
import { hasForest, plant } from './field/vegetation';
import { routeArchitecture } from '../render/suwa-materials';
import type { GameContext } from '../core/context';
import { type ChunkedBatch, M, P } from './batch';

type Point = { s: number; l: number; };
interface Box extends Point {
  id: number;
  // 長軸の単位ベクトル、その軸と直交軸それぞれの半幅、外接範囲
  x: number; y: number; u: number; v: number; hs: number; hl: number;
  kind: string;
}
type Lane = { pc: number[]; w: number; cls: number; first: number; last: number; };
type Front = { a: Point; b: Point; length: number; foot: boolean; };
type Clear = (s: number, l: number, hs: number, hl: number) => boolean;
type Bounds = { s0: number; s1: number; l0: number; l1: number; };
const lawn = [0x7b876e, 0x889475, 0x788769, 0x91967e, 0x788569];
const gravel = [0x988f80, 0x8f8e84, 0xa69e91, 0x999d90];
const paving = [0x818380, 0x797c7e, 0x8e8f8d];

function box(id: number, s: number, l: number, u: number, v: number, x: number, y: number, kind: string): Box {
  return { id, s, l, u, v, x, y, kind, hs: Math.abs(x) * u + Math.abs(y) * v, hl: Math.abs(y) * u + Math.abs(x) * v };
}

function mix(a: Point, b: Point, t: number) {
  return { s: a.s + (b.s - a.s) * t, l: a.l + (b.l - a.l) * t };
}

// 凸多角形を半平面で切る。道路に平行でない家でも、敷地の手前だけは道に沿う。
function clip(poly: Point[], x: number, y: number, k: number) {
  let p = poly[poly.length - 1], d = x * p.s + y * p.l - k;
  const result: Point[] = [];
  for (const q of poly) {
    const e = x * q.s + y * q.l - k;
    if (d * e < 0) result.push(mix(p, q, d / (d - e)));
    if (e <= 0) result.push(q);
    p = q; d = e;
  }
  return result;
}

function radius(b: Box, x: number, y: number) {
  return b.u * Math.abs(b.x * x + b.y * y) + b.v * Math.abs(b.x * y - b.y * x);
}

// 分離軸は隣同士で必ず同じものを選ぶ。同率の軸があるときも列挙順を固定。
function divide(a: Box, b: Box, poly: Point[]) {
  let best = -Infinity, nx = 0, ny = 0, limit = 0;
  const road = b.id < 0;
  const axis = (x: number, y: number) => {
    const delta = (b.s - a.s) * x + (b.l - a.l) * y;
    const u = radius(a, x, y), r = radius(b, x, y), gap = Math.abs(delta) - u - r;
    if (gap <= best) return;
    best = gap; nx = delta < 0 ? -x : x; ny = delta < 0 ? -y : y;
    limit = u + (road || gap < 0 ? gap : gap * .5);
  };
  if (road) {
    // 短い折れ線を含む道路は側面を優先。行き止まりの先に無限に延長しない。
    axis(-b.y, b.x);
    if (best < 0 || Math.abs((a.s - b.s) * b.x + (a.l - b.l) * b.y) > b.u + radius(a, b.x, b.y)) axis(b.x, b.y);
  } else for (const ob of a.id < b.id ? [a, b] : [b, a]) {
    axis(ob.x, ob.y); axis(-ob.y, ob.x);
  }
  if (limit <= .2) return [];
  if (best > (road ? 13 : 26)) return poly;
  return clip(poly, nx, ny, nx * a.s + ny * a.l + limit - (road ? .08 : .13));
}

function frontage(poly: Point[], neighbors: Box[]) {
  let picked: Front | undefined;
  for (const r of neighbors) {
    if (r.id >= 0 || r.kind === 'crossing') continue;
    const along = (p: Point) => (p.s - r.s) * r.x + (p.l - r.l) * r.y;
    const side = (p: Point) => (p.l - r.l) * r.x - (p.s - r.s) * r.y;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (Math.abs(Math.abs(side(a)) - r.v - .08) > .02 || Math.abs(side(a) - side(b)) > .02) continue;
      const start = along(a), end = along(b), low = Math.max(-r.u, Math.min(start, end)), high = Math.min(r.u, Math.max(start, end));
      if (high - low < (picked?.length ?? 3.2)) continue;
      picked = {
        a: mix(a, b, (low - start) / (end - start)), b: mix(a, b, (high - start) / (end - start)),
        length: high - low, foot: r.kind === 'path'
      };
    }
  }
  return picked;
}

function boundsOf(poly: Point[]): Bounds {
  let s0 = Infinity, s1 = -Infinity, l0 = Infinity, l1 = -Infinity;
  for (const p of poly) { s0 = Math.min(s0, p.s); s1 = Math.max(s1, p.s); l0 = Math.min(l0, p.l); l1 = Math.max(l1, p.l); }
  return { s0, s1, l0, l1 };
}

export function buildParcels(
  ctx: GameContext, chunks: ChunkedBatch, rows: number[][], lanes: Lane[],
  clear: Clear, ground: (s: number) => number, railEdge: (s: number, l: number) => number,
  roadBlocksWall?: (x: number, z: number, len: number, wid: number, angle: number) => boolean,
  replacement?: {removed: ReadonlySet<number[]>; parcelRows: ReadonlySet<number[]>},
) {
  const stats = { lots: 0, paths: 0, walls: 0, triangles: 0 };
  const frame=minatoFrame(ctx.route),senshu=midRange(ctx);
  const quality=routeArchitecture(ctx), hedgeBudget=new Map<number,number>();
  const tone = new Color();
  const grid = new Map<number, Box[]>(), houses: Box[] = [];
  const index = (p: Box, add: boolean) => {
    const pad = add ? 0 : 24, result: Box[] = [];
    for (let i = Math.floor((p.s - p.hs - pad) / 32); i <= Math.floor((p.s + p.hs + pad) / 32); i++)
      for (let j = Math.floor((p.l - p.hl - pad) / 32); j <= Math.floor((p.l + p.hl + pad) / 32); j++) {
        const key = i * 65536 + j, block = grid.get(key);
        if (add) { if (block) block.push(p); else grid.set(key, [p]); }
        else if (block) for (const b of block) {
          if (p === b || Math.abs(b.s - p.s) > p.hs + b.hs + pad || Math.abs(b.l - p.l) > p.hl + b.hl + pad || result.includes(b)) continue;
          result.push(b);
        }
      }
    return result;
  };
  const compact=new Set<Box>();
  // Preserve the original hedge height seed on streets beyond the new
  // lots. Number the old rows, even those replaced, then append new ones.
  let lotId=0;
  for (const row of replacement?[...rows,...replacement.parcelRows]:rows) {
    const [s, l, w, d, deg, , code]=row;
    const a = deg * Math.PI / 180;
    const h = box(lotId, s, l, Math.max(3, w) / 2, Math.max(3, d) / 2, Math.cos(a), Math.sin(a), String.fromCharCode(code));
    if (Math.abs(l - 2) - h.hl > 140) continue;
    lotId++;
    if(replacement?.removed.has(row))continue;
    if(replacement?.parcelRows.has(row))compact.add(h);
    houses.push(h); index(h, true);
  }
  let id = -1;
  for (const { pc, cls, w, first, last } of lanes) for (let i = 2; i < pc.length; i += 2) {
    const s = pc[i - 2], l = pc[i - 1], start = i;
    // 線路付近で3mごとに分けた直線を戻す。1区間の長さを間口と取り違えない。
    while (i + 3 < pc.length) {
      const x = pc[i] - s, y = pc[i + 1] - l, dx = pc[i + 2] - pc[i], dy = pc[i + 3] - pc[i + 1];
      if (x * dx + y * dy <= 0 || Math.abs(x * dy - y * dx) > 1e-5 || x * x + y * y >= 1024) break;
      i += 2;
    }
    const ds = pc[i] - s, dl = pc[i + 1] - l, length = Math.hypot(ds, dl);
    const width = Math.max(w, start === 2 ? first : w, i === pc.length - 2 ? last : w);
    if (length < .01 || Math.abs(l + dl / 2 - 2) - Math.abs(dl / 2) - width > 140) continue;
    index(box(id--, s + ds / 2, l + dl / 2, length / 2, width / 2, ds / length, dl / length, cls === 0 ? 'crossing' : cls === 4 ? 'path' : 'street'), true);
  }
  for (const h of houses) {
    const distance = Math.abs(h.l - 2);
    if (distance > 110 || !['h', 'a', 'c', 'i'].includes(h.kind) || Math.max(h.u, h.v) > 18 || Math.min(h.u, h.v) < 2) continue;
    const seed = Math.abs(Math.imul(Math.round(h.u * 83 + h.v * 139 + distance * 89), 0x9e3779b1)) >>> 0;
    const district = Math.floor(h.s / 105) * 37 + Math.floor(h.l / 55) * 13;
    const city=compact.has(h);
    // Dense small plots beside the four-track viaduct mostly open onto
    // paved alleys. Keep the original mapped green and public areas clear.
    const garden = h.kind === 'h' && (seed + Math.abs(district)) % 10 < (city?1:8);
    const large = h.kind === 'i' || h.kind === 'c' || h.kind === 'a' && h.u > 8;
    const distanceAlong=frame?.physical(h.s)??0;
    const localLot=senshu&&h.s>senshu.from&&h.s<senshu.to;
    const viaduct=(city||localLot||distanceAlong>=7810 && distanceAlong<=10600) && distance<77;
    const palette = garden ? lawn : large||city&&seed%3 ? paving : gravel;
    const neighbors = index(h, false);
    const corner = (u: number, v: number) => ({ s: h.s + h.x * u - h.y * v, l: h.l + h.y * u + h.x * v });
    const u = h.u + 7.4, v = h.v + 8.5;
    let poly = [corner(-u, -v), corner(u, -v), corner(u, v), corner(-u, v)];
    const side = h.l < 2 ? -1 : 1;
    poly = clip(poly, 0, -side, -side * railEdge(h.s, h.l));
    for (const n of neighbors) {
      if (poly.length < 3) break;
      poly = divide(h, n, poly);
    }
    if (poly.length < 3) continue;
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      area += p.s * q.l - q.s * p.l;
    }
    if (area / 2 < 4 * h.u * h.v + 18) continue; // 密集地の隙間に小片を散らさない
    const { s0, s1, l0, l1 } = boundsOf(poly);
    if (!clear((s0 + s1) / 2, (l0 + l1) / 2, (s1 - s0) / 2, (l1 - l0) / 2)) continue;
    const b = chunks.at(h.s); b.parent = null;
    const surface = (points: Point[], y: number, color: number, shade = false) => {
      const verts = points.map(({ s, l }) => {
        const p = ctx.track.at(s, l, 0);
        return [p.x, ground(s) + y, p.z];
      });
      const tris: number[] = [];
      // 建物の接地部だけを暗くする。形に追従する頂点色なので影用の画像・描画回数は増えない。
      if (shade && distance < 77) {
        tone.set(color);
        const colors: number[] = [], normals: number[] = [];
        const c = ctx.track.at(h.s, h.l, 0), height = ground(h.s) + y;
        const along=viaduct?ctx.track.at(h.s+h.x,h.l+h.y,0).sub(c).normalize():c;
        for (let i = 0; i < verts.length; i++) {
          const a = verts[i], p = verts[(i + 1) % verts.length];
          if ((a[0] - c.x) * (p[2] - c.z) - (a[2] - c.z) * (p[0] - c.x) < .01) continue;
          if(viaduct){
            // Along each radial, find where the actual house meets the
            // parcel. Concentrate occlusion in the base of the facade.
            const inner=(v:number[])=>{
              const ds=v[0]-c.x,dz=v[2]-c.z;
              const t=Math.min(.91,1/Math.max(Math.abs((ds*along.x+dz*along.z)/h.u),
                Math.abs((ds*along.z-dz*along.x)/h.v)));
              return [c.x+ds*t,height+(v[1]-height)*t,c.z+dz*t];
            };
            const u=inner(a),v=inner(p);
            tris.push(c.x,height,c.z,...v,...u,...u,...v,...p,...u,...p,...a);
            for(const f of [.39,.5,.5,.5,.5,1,.5,1,1]){
              normals.push(0,1,0);colors.push(tone.r*f,tone.g*f,tone.b*f);
            }
            continue;
          }
          tris.push(c.x, height, c.z, ...p, ...a);
          normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
          colors.push(tone.r * .40, tone.g * .42, tone.b * .45, tone.r, tone.g, tone.b, tone.r, tone.g, tone.b);
        }
        if (tris.length) b.addColored(garden && quality && distance<=82?'grass-look':localLot?'minato-soil':'body', tris, normals, colors);
        stats.triangles += tris.length / 9;
        return;
      }
      for (let i = 2; i < verts.length; i++) {
        const [a, p, q] = [verts[0], verts[i - 1], verts[i]];
        const up = (p[2] - a[2]) * (q[0] - a[0]) - (p[0] - a[0]) * (q[2] - a[2]);
        if (up > .002) tris.push(...a, ...p, ...q);
        else if (up < -.002) tris.push(...a, ...q, ...p);
      }
      if (tris.length) b.addTris('body', tris, color);
      stats.triangles += tris.length / 9;
    };
    surface(poly, .018, palette[Math.abs(district) % palette.length], true);
    stats.lots++;
    if (distance > 85) continue;
    const front = frontage(poly, neighbors);
    if (!front) continue;
    const { a, b: end, length, foot } = front;
    const ds = (end.s - a.s) / length, dl = (end.l - a.l) / length;
    const depth = Math.abs((h.s - a.s) * dl - (h.l - a.l) * ds) - radius(h, -dl, ds);
    if (depth < .8) continue;
    const width = foot || depth < 3 || length < 5 ? 1.4 : large ? 4 : 2.8;
    const t = (seed % 2 ? .33 : .67), half = Math.min(.31, width / (2 * length));
    const edge = mix(a, end, t), along = (edge.s - h.s) * h.x + (edge.l - h.l) * h.y, across = (edge.l - h.l) * h.x - (edge.s - h.s) * h.y;
    const ratio = .92 / Math.max(Math.abs(along) / h.u, Math.abs(across) / h.v);
    const leftGate = mix(a, end, t - half), rightGate = mix(a, end, t + half);
    // 接道が取れた家だけに玄関までのアプローチ。道路端ではなく側面から入る。
    surface([leftGate, rightGate, mix(h, rightGate, ratio), mix(h, leftGate, ratio)], .045, large ? 0x9a9a92 : 0xb6b1a5);
    stats.paths++;
    if (length < 6.2 || depth < 1.8 || distance > 73 || large) continue;
    const left = t < .5, p = mix(a, end, left ? t + half + .06 : .1), q = mix(a, end, left ? .9 : t - half - .06);
    const insideA = mix(p, h, .12), insideB = mix(q, h, .12);
    const A = ctx.track.at(insideA.s, insideA.l, 0), B = ctx.track.at(insideB.s, insideB.l, 0);
    const len = Math.hypot(B.x - A.x, B.z - A.z), y0 = ground(insideA.s), y1 = ground(insideB.s);
    if (len < 2.4 || Math.abs(y1 - y0) > .22) continue;
    // 曲線内側では敷地の線路方向だけが縮む。建物と塀は剛体なので、投影後の矩形同士も確認。
    const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2, ux = (B.x - A.x) / len, uz = (B.z - A.z) / len;
    const thickness = garden ? .74 : .23;
    const overlapsWall = (house: Box) => {
      if (house.id < 0) return false;
      const r = ctx.track.trackAt(house.s);
      const vx = r.rz * house.x + r.rx * house.y, vz = -r.rx * house.x + r.rz * house.y;
      const dx = x - r.x - r.rx * house.l, dz = z - r.z - r.rz * house.l;
      const cos = Math.abs(ux * vx + uz * vz), sin = Math.abs(ux * vz - uz * vx);
      const u = house.u + .14, v = house.v + .14;
      return Math.abs(dx * ux + dz * uz) <= len / 2 + u * cos + v * sin &&
        Math.abs(dx * uz - dz * ux) <= thickness / 2 + u * sin + v * cos &&
        Math.abs(dx * vx + dz * vz) <= u + (len * cos + thickness * sin) / 2 &&
        Math.abs(dx * vz - dz * vx) <= v + (len * sin + thickness * cos) / 2;
    };
    if (overlapsWall(h) || neighbors.some(overlapsWall) ||
      roadBlocksWall?.(x, z, len + .15, thickness + .15, Math.atan2(uz, ux))) continue;
    const angle=Math.atan2(-uz,ux), base=Math.min(y0,y1)-.04;
    const bin=Math.floor(h.s/300), used=hedgeBudget.get(bin)??0;
    if (garden && quality && distance<=44 && used<12 && hasForest(ctx.scene)) {
      hedgeBudget.set(bin,used+1);
      // Keep the clipped base, driveway and original 0.74 m width. The tops
      // share the same leaf masks, road test and 140 m cull as planted beds.
      b.add('body',P.boxB,M(x,base,z,angle,len,.60,.62),0x526747);
      const n=Math.min(14,1+Math.ceil((len-.72)/.53));
      for(let i=0;i<n;i++){
        const offset=(i/(n-1)-.5)*(len-.72);
        const height=.59+((h.id+i*3)%5)*.019;
        plant(ctx.scene,ctx.scene,'Bush',M(x+ux*offset,base+.40,z+uz*offset,angle+i*2.4),height,.35);
      }
      stats.walls++; stats.triangles+=12;
    } else {
      b.add('body', P.boxB, M(x, base, z, angle, len, garden ? 1.08 : .88, thickness), garden ? 0x52673e : 0x8a8981);
      stats.walls++; stats.triangles += 12;
    }
  }
  return stats;
}
