// CPU-side geometry acceptance fixture. Tests the occupied volume above the rendered road,
// never the X/Z projection alone: an overpass with adequate clearance is not a blocker.
import { Matrix4, Vector3 } from 'three';

type Position = { x: number; y: number; z: number };
export type Probe = Position & { label: string };
type Bounds = readonly [number, number, number, number, number, number];
type Solid = { inverse: Matrix4; local: Bounds; world: Bounds; label: string; cylinder: boolean };
export type ClearanceHit = { point: Probe; blocker: string };
const SIZE = 16, tile = (n: number) => Math.floor(n / SIZE);
const key = (x: number, z: number) => x * 65536 + z;
const p = new Vector3(), q = new Vector3();
const ROAD_CLEARANCE = [0.23, 3] as const;

export class RoadClearance {
  private grid = new Map<number, Solid[]>();

  addSolid(matrix: Matrix4, local: Bounds, label: string, cylinder = false) {
    if (Math.abs(matrix.determinant()) < 1e-10) return;
    const inverse = matrix.clone().invert();
    const world: [number, number, number, number, number, number] =
      [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const x of [local[0], local[3]]) for (const y of [local[1], local[4]]) for (const z of [local[2], local[5]]) {
      const v = p.set(x, y, z).applyMatrix4(matrix);
      world[0] = Math.min(world[0], v.x); world[3] = Math.max(world[3], v.x);
      world[1] = Math.min(world[1], v.y); world[4] = Math.max(world[4], v.y);
      world[2] = Math.min(world[2], v.z); world[5] = Math.max(world[5], v.z);
    }
    if (world[4] - world[1] < ROAD_CLEARANCE[0]) return; // paint and thin caps on the road
    const solid = { inverse, local, world, label, cylinder };
    for (let x = tile(world[0]); x <= tile(world[3]); x++) for (let z = tile(world[2]); z <= tile(world[5]); z++) {
      const k = key(x, z), cell = this.grid.get(k);
      if (cell) cell.push(solid); else this.grid.set(k, [solid]);
    }
  }

  find(point: Probe): ClearanceHit | undefined {
    for (const solid of this.grid.get(key(tile(point.x), tile(point.z))) ?? []) {
      const { world } = solid;
      if (point.x < world[0] || point.x > world[3] || point.z < world[2] || point.z > world[5]
        || point.y + ROAD_CLEARANCE[0] > world[4] || point.y + ROAD_CLEARANCE[1] < world[1]) continue;
      p.set(point.x, point.y + ROAD_CLEARANCE[0], point.z).applyMatrix4(solid.inverse);
      q.set(point.x, point.y + ROAD_CLEARANCE[1], point.z).applyMatrix4(solid.inverse);
      let lo = 0, hi = 1;
      for (let i = 0; i < 3; i++) {
        const a = p.getComponent(i), d = q.getComponent(i) - a;
        const min = solid.local[i], max = solid.local[i + 3];
        if (Math.abs(d) < 1e-8) {
          if (a < min || a > max) { lo = 2; break; }
          continue;
        }
        const u = (min - a) / d, v = (max - a) / d;
        lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
      }
      if (lo > hi) continue;
      if (solid.cylinder) {
        // Conservative round envelope (the actual 6/10-sided shape is slightly smaller).
        const dx = q.x - p.x, dz = q.z - p.z;
        const t = Math.max(lo, Math.min(hi, -(p.x * dx + p.z * dz) / (dx * dx + dz * dz || 1)));
        if ((p.x + dx * t) ** 2 + (p.z + dz * t) ** 2 > .5 ** 2) continue;
      }
      return { point, blocker: solid.label };
    }
  }
}

export const UNIT_BOX = [-.5, -.5, -.5, .5, .5, .5] as const;
export const BASE_BOX = [-.5, 0, -.5, .5, 1, .5] as const;

export class RoadSurface {
  private tiles = new Map<number, Float32Array[]>();
  add(vertices: ArrayLike<number>) {
    for (let i = 0; i + 8 < vertices.length; i += 9) {
      const t = Float32Array.from({ length: 9 }, (_, k) => vertices[i + k]);
      if (!t.every(Number.isFinite)) throw new Error('Non-finite road vertex');
      const det = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2]);
      if (Math.abs(det) < 1e-7) continue; // vertical paint/curbs
      for (let x = tile(Math.min(t[0], t[3], t[6])); x <= tile(Math.max(t[0], t[3], t[6])); x++)
        for (let z = tile(Math.min(t[2], t[5], t[8])); z <= tile(Math.max(t[2], t[5], t[8])); z++) {
          const k = key(x, z), cell = this.tiles.get(k);
          if (cell) cell.push(t); else this.tiles.set(k, [t]);
        }
    }
  }
  at(p: Position, tolerance: number): number | undefined {
    let found: number | undefined;
    for (const t of this.tiles.get(key(tile(p.x), tile(p.z))) ?? []) {
      const dx = p.x - t[0], dz = p.z - t[2];
      const ux = t[3] - t[0], uz = t[5] - t[2], vx = t[6] - t[0], vz = t[8] - t[2];
      const det = ux * vz - uz * vx;
      const u = (dx * vz - dz * vx) / det, v = (ux * dz - uz * dx) / det;
      if (u < -1e-5 || v < -1e-5 || u + v > 1 + 1e-5) continue;
      const y = t[1] + u * (t[4] - t[1]) + v * (t[7] - t[1]);
      const dist = Math.abs(y - p.y);
      if (dist <= tolerance && (found === undefined || dist < Math.abs(found - p.y))) found = y;
    }
    return found;
  }
}

/** Inspect all along the actual connection, not only the first few metres at the rail edge. */
export function* roadProbes(path: readonly Position[], width: number, label: string, step = 1): Generator<Probe> {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < .01) continue;
    const n = Math.ceil(len / step);
    for (let k = 0; k < n; k++) for (const d of [-width * .25, 0, width * .25]) {
      const f = (k + .5) / n;
      yield { x: a.x + dx * f - dz / len * d, y: a.y + (b.y - a.y) * f,
        z: a.z + dz * f + dx / len * d, label };
    }
  }
}
