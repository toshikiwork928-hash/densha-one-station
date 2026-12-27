// 描いた路面の中心線と道幅を、曲線の投影・踏切への取り付けを済ませたワールド座標で控える。
// 木のモデルが届いて樹冠の実寸が分かるまでの一時索引。走行中の当たり判定には使わない。
import type { GameContext } from '../core/context';

type Point = { x: number; z: number; y?: number };
type RoadAudit = (points: readonly Point[], width: number) => void;
const audits = new WeakMap<GameContext, RoadAudit>();
/** QA only: read the same centerline that the scenery builder reserves; no record is kept in-game. */
export function observeReservedRoad(ctx: GameContext, audit: RoadAudit): () => void {
  audits.set(ctx, audit);
  return () => { if (audits.get(ctx) === audit) audits.delete(ctx); };
}
type Strip = { x: number; z: number; dx: number; dz: number; r: number; ceilingY?: number };
const cells = new WeakMap<GameContext, Map<number, Strip[]>>();
const tile = (v: number) => Math.floor(v / 32);
const key = (i: number, j: number) => i * 65536 + j;

export function reserveRoad(ctx: GameContext, points: readonly Point[], width: number, ceilingY?: number): void {
  audits.get(ctx)?.(points, width);
  reserveParking(ctx, points, width, ceilingY);
}

/** 駐車マスも植栽の除外範囲に入れる。道路の接続検査には含めない。 */
export function reserveParking(ctx: GameContext, points: readonly Point[], width: number, ceilingY?: number): void {
  let grid = cells.get(ctx);
  if (!grid) cells.set(ctx, grid = new Map());
  const r = width / 2;
  for (let n = 1; n < points.length; n++) {
    const a = points[n - 1], b = points[n];
    const strip: Strip = { x: a.x, z: a.z, dx: b.x - a.x, dz: b.z - a.z, r };
    if (ceilingY !== undefined) strip.ceilingY = ceilingY;
    const x0 = tile(Math.min(a.x, b.x) - r), x1 = tile(Math.max(a.x, b.x) + r);
    const z0 = tile(Math.min(a.z, b.z) - r), z1 = tile(Math.max(a.z, b.z) + r);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = key(i, j), row = grid.get(k);
      if (row) row.push(strip); else grid.set(k, [strip]);
    }
  }
}

/** 道路との距離は端点も含む。半径は幹ではなく、横に張り出した葉の先まで。 */
export function onPavement(ctx: GameContext, p: Point, radius: number): boolean {
  const grid = cells.get(ctx);
  if (!grid) return false;
  const x0 = tile(p.x - radius), x1 = tile(p.x + radius);
  const z0 = tile(p.z - radius), z1 = tile(p.z + radius);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
    const row = grid.get(key(i, j));
    if (!row) continue;
    for (const { x, z, dx, dz, r, ceilingY } of row) {
      // 実際に床を渡した車路の上だけ、上階の植栽を残す。
      // 高さ不明の照会と屋外道路は従来どおり平面全体で判定する。
      if (ceilingY !== undefined && p.y !== undefined && p.y > ceilingY) continue;
      const u = p.x - x, v = p.z - z;
      const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz || 1)));
      if ((u - t * dx) ** 2 + (v - t * dz) ** 2 <= (radius + r) ** 2) return true;
    }
  }
  return false;
}

export function releaseRoadVerge(ctx: GameContext): void { cells.delete(ctx); }
