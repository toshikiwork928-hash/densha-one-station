// 絵に使う道だけを基準に家並みを作る。元地図の省略された小道には家を向けない。
import { buildRoadCollisionIndex } from './road-collision';

export interface FrontageLane {
  pc: number[]; cls: number; w: number; first: number; last: number;
}
type Segment = { a: number; b: number; x: number; y: number; length: number; w: number; w1: number };
const CELL = 24;

export function streetFrontages(lanes: readonly FrontageLane[]) {
  const cells = new Map<number, Segment[]>();
  const key = (s: number, l: number) => s * 65536 + l;
  for (const { pc, cls, w, first, last } of lanes) {
    if (cls === 0 || cls === 4) continue;
    for (let i = 0; i + 3 < pc.length; i += 2) {
      const a = pc[i], b = pc[i + 1], ds = pc[i + 2] - a, dl = pc[i + 3] - b, length = Math.hypot(ds, dl);
      if (length < .1) continue;
      const segment = { a, b, x: ds / length, y: dl / length, length, w: i === 0 ? first : w, w1: i === pc.length - 4 ? last : w };
      for (let s = Math.floor((Math.min(a, a + ds) - 28) / CELL); s <= Math.floor((Math.max(a, a + ds) + 28) / CELL); s++)
        for (let l = Math.floor((Math.min(b, b + dl) - 28) / CELL); l <= Math.floor((Math.max(b, b + dl) + 28) / CELL); l++) {
          const id = key(s, l), list = cells.get(id);
          if (list) list.push(segment); else cells.set(id, [segment]);
        }
    }
  }
  return (s: number, l: number) => {
    let distance = 25, best: { s: number; l: number; angle: number; side: number; half: number; offset: number } | undefined;
    for (const p of cells.get(key(Math.floor(s / CELL), Math.floor(l / CELL))) ?? []) {
      const ds = s - p.a, dl = l - p.b, t = ds * p.x + dl * p.y;
      // 曲がり角の周囲では角をまたいで住宅の向きや位置を合わせない。
      if (t < 0 || t > p.length) continue;
      const offset = dl * p.x - ds * p.y, half = (p.w + (p.w1 - p.w) * t / p.length) / 2;
      if (Math.abs(offset) - half >= distance) continue;
      distance = Math.abs(offset) - half;
      best = { s: p.a + p.x * t, l: p.b + p.y * t, angle: Math.atan2(p.y, p.x), side: Math.sign(offset), offset, half };
    }
    return best;
  };
}

// 曲線区間では s/lat を平面座標の代わりに使うと、剛体の建物が実際の道にはみ出す。
// 短い区間に分けてレンダラーと同じワールド座標に写した道路帯も照合する。
export function physicalStreetIndex(
  lanes: readonly FrontageLane[], project: (s: number, l: number) => { x: number; z: number },
) {
  return buildRoadCollisionIndex(lanes.flatMap(({ pc, cls, w, first, last }) => {
    const pieces: [number, number, string, number[]][] = [];
    for (let i = 0; i + 3 < pc.length; i += 2) {
      const a = pc[i], b = pc[i + 1], ds = pc[i + 2] - a, dl = pc[i + 3] - b;
      const n = Math.ceil(Math.hypot(ds, dl) / 6);
      const width = Math.max(w, i === 0 ? first : w, i === pc.length - 4 ? last : w);
      const verts = [project(a, b)];
      for (let j = 1; j <= n; j++) verts.push(project(a + ds * j / n, b + dl * j / n));
      pieces.push([cls, width, '', verts.flatMap(p => [p.x, p.z])]);
    }
    return pieces;
  }));
}
