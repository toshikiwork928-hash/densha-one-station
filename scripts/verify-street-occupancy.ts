import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createRng } from '../src/core/rng';
import { streetOccupancy } from '../src/world/street-occupancy';

const rng = createRng(32115), boxes: Box3[] = [];
for (let i = 0; i < 8000; i++) {
  const x = rng() * 800 - 400, y = 5 * Math.floor(rng() * 3), z = rng() * 70000 - 18000;
  boxes.push(new Box3(new Vector3(x, y, z), new Vector3(x + 2 + rng() * 16, y + 2, z + 15 + rng() * 240)));
}
// Cell boundary, exact touch, height, duplicates and inclusive overlap.
for (const [x, y, z] of [[-105, 0, -100], [-100, 0, -90], [-100, 10, -90], [-100, 10, -90]])
  boxes.push(new Box3(new Vector3(x, y, z), new Vector3(x + 5, y + 5, z + 10)));
boxes.sort((a, b) => (b.max.z - b.min.z) - (a.max.z - a.min.z));
const occupied: Box3[] = [];
const original = (bounds: Box3) => {
  if (occupied.some(box => box.intersectsBox(bounds))) return false;
  occupied.push(bounds); return true;
};
let tests = 0;
const intersects = Box3.prototype.intersectsBox;
Box3.prototype.intersectsBox = function(other) { tests++; return intersects.call(this, other); };
function measure(reserve: (box: Box3) => boolean) {
  tests = 0; const start = performance.now();
  const selected = boxes.map(reserve);
  return { selected, tests, ms: +(performance.now() - start).toFixed(1) };
}
const before = measure(original), after = measure(streetOccupancy());
assert.deepEqual(after.selected, before.selected);
assert.ok(after.tests < before.tests / 100, 'sparse long corridors should not scan earlier stations');
console.log({ count: boxes.length, accepted: after.selected.filter(Boolean).length, tests: [before.tests, after.tests], ms: [before.ms, after.ms] });
