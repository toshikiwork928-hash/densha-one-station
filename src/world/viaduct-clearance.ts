import type { Track } from '../route/track';
import type { Terrain } from './terrain';

type Box = {
  x: number; z: number; nx: number; nz: number; rw: number; rl: number; bottom: number; top: number;
};

/** 進行方向に直交した矩形の柱・梁・桁の空間索引。曲線のある区間は s/lat の距離と実際に
 * 描く距離が違う。投影後の水平2軸×双方と、鉛直の離隔を検査して低い物だけは残す。 */
export function viaductClearance(track: Track, terrain: Terrain) {
  const grid = new Map<number, Box[]>(), cell = (v: number) => Math.floor(v / 32);
  const add = (q: Box) => {
    const radius = q.rw + q.rl;
    for (let i = cell(q.x - radius); i <= cell(q.x + radius); i++) {
      for (let j = cell(q.z - radius); j <= cell(q.z + radius); j++) {
        const k = i * 65536 + j, list = grid.get(k);
        if (list) list.push(q); else grid.set(k, [q]);
      }
    }
  };
  const hits = ({ x, z, nx, nz, rw, rl, bottom, top }: Box) => {
    const radius = rw + rl;
    for (let i = cell(x - radius); i <= cell(x + radius); i++) {
      for (let j = cell(z - radius); j <= cell(z + radius); j++) {
        const list = grid.get(i * 65536 + j);
        if (!list) continue;
        for (const b of list) {
          if (top < b.bottom || bottom > b.top) continue;
          const dx = x - b.x, dz = z - b.z;
          const cos = Math.abs(nx * b.nx + nz * b.nz), sin = Math.abs(nx * b.nz - nz * b.nx);
          if (Math.abs(dx * nx + dz * nz) > rw + b.rw * cos + b.rl * sin) continue;
          if (Math.abs(dx * nz - dz * nx) > rl + b.rw * sin + b.rl * cos) continue;
          if (Math.abs(dx * b.nx + dz * b.nz) > b.rw + rw * cos + rl * sin) continue;
          if (Math.abs(dx * b.nz - dz * b.nx) > b.rl + rw * sin + rl * cos) continue;
          return true;
        }
      }
    }
    return false;
  };
  const obstructs = (s: number, l: number, len: number, wid: number, angle: number, h: number) => {
    if (!grid.size) return false;
    const p = track.trackAt(s), a = angle + p.phi;
    const x = p.x + p.rx * l, z = p.z + p.rz * l;
    const bottom = terrain.dryY(s) + terrain.reliefY(s, l);
    return hits({ x, z, nx: Math.sin(a), nz: -Math.cos(a), rw: len / 2, rl: wid / 2, bottom, top: bottom + h });
  };
  return { add, hits, obstructs };
}

/** 長方形の外壁だけではなく、近景キットのランダムな階数、屋根と塔屋も含めた上限。 */
export function buildingRoof(row: number[], near: boolean) {
  const w = Math.max(3, row[2]), d = Math.max(3, row[3]), floors = Math.max(1, Math.min(45, row[5]));
  const kind = String.fromCharCode(row[6]);
  if (near) {
    if (kind === 'h' && w < 16 && d < 16) return 9.8;
    if ((kind === 'a' || kind === 'h') && floors <= 3 && w < 40) return 10;
    if (kind === 'c' && floors <= 3 && w < 24) return 10.2;
    if ((kind === 'a' || kind === 'c') && floors >= 4 && w < 60 && d < 30) return 3.3 + 2.95 * floors;
  }
  if (kind === 'i') return 7.6 + 1.5 * floors;
  if (kind === 'h') return .35 + 2.8 * floors + .32 * Math.min(w, d);
  const box = .4 + 3.1 * floors;
  if (kind === 'g' || kind === 'r') return box + (kind === 'r' ? .45 : .32) * Math.min(w, d);
  return box + (floors >= 4 && w > 10 ? 3.1 : .7);
}
