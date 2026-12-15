import assert from 'node:assert/strict';
import { keepShoppingAccessOutside } from '../src/world/landmark-road';
const b = { from: 10, to: 20, lat0: -5, lat1: 5 }, width = 6;
const safe = [0, -30, 40, -30];
assert.equal(keepShoppingAccessOutside(safe, width, [b]), safe);
const crosses = [0, 2, 14, 0, 40, 0], rerouted = keepShoppingAccessOutside(crosses, width, [b]);
assert.deepEqual(rerouted.slice(0, 2), crosses.slice(0, 2));
assert.deepEqual(rerouted.slice(-2), crosses.slice(-2));
assert(rerouted.length > crosses.length);
for (let i = 2; i < rerouted.length; i += 2) for (let k = 0; k < 30; k++) {
  const t = k / 30, s = rerouted[i - 2] * (1 - t) + rerouted[i] * t, l = rerouted[i - 1] * (1 - t) + rerouted[i + 1] * t;
  assert(s < b.from - width / 2 || s > b.to + width / 2 || l < b.lat0 - width / 2 || l > b.lat1 + width / 2);
}
const endsInside = keepShoppingAccessOutside([0, 0, 12, 0], width, [b]);
assert(endsInside.at(-2)! < b.from - width / 2);
assert.deepEqual(keepShoppingAccessOutside([11, 0, 15, 0], width, [b]), []);
console.log('Sakai landmark: connecting road bypasses the solid footprint; legitimate mall entrance stops at plot edge');
