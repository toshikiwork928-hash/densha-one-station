import { GeoBatch, M, P } from './batch';
import type { BoardingSlab } from './scenery-pilot-boarding';

// Work in the actual slab frame (local +Z is the low-s end). Split floors
// declare only physical ends. A connection is kept open, but never used for
// waiting passengers. Merge with the existing station material and culling.
export function platformEnd(batch: GeoBatch, floor: BoardingSlab, end: -1 | 1,
  access = false, worldBatch = false) {
  const ends: number[] = floor.userData.platformEnds ??= [];
  if (ends.includes(end)) return;
  ends.push(end);
  if (access) return;
  const {width, height, depth} = floor.geometry.parameters;
  // At the height of the upper rail the clearance envelope is 1.90 m.
  // Keep the entire 15 cm foot inside as well (1.51 + .55 - .075 = 1.985 m).
  const span = width - 1.10, z = end * (depth / 2 - .32);
  const bays = Math.ceil(span / 1.6), pitch = span / bays;
  const previous = batch.parent;
  floor.updateWorldMatrix(true, false);
  batch.parent = worldBatch ? floor.matrixWorld : floor.matrix;
  function bar(x: number, y: number, w: number, h: number, d: number, color: number, top = false) {
    batch.add('body', P.box, M(x, height / 2 + y, z, 0, w, h, d), color, undefined, top ? 'platform-end' : undefined);
  }
  for (let i = 0; i <= bays; i++) {
    const x = i * pitch - span / 2;
    bar(x, .58, .072, 1.16, .072, 0x69777b);
    bar(x, .045, .15, .09, .15, 0x555f63);
    if (i === 0 || i === bays) bar(x, .95, .078, .15, .078, 0xf5bd37);
    if (i === bays) continue;
    const bars = Math.ceil(pitch / .17);
    for (let j = 1; j < bars; j++) bar(x + j * pitch / bars, .675, .026, .91, .03, 0xa0acaf);
  }
  bar(0, 1.17, span + .09, .065, .081, 0xc1c8c7, true);
  bar(0, .2, span, .052, .055, 0x778589);
  batch.parent = previous;
}

// Leave room around slab seams as well as a clear zone at true platform ends.
export function insidePlatform(floor: BoardingSlab, z: number) {
  const half = floor.geometry.parameters.depth / 2;
  const ends: number[] = floor.userData.platformEnds ?? [-1, 1];
  return z >= -half + (ends.includes(-1) ? 6 : .65) && z <= half - (ends.includes(1) ? 6 : .65);
}
