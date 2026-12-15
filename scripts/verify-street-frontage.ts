import assert from 'node:assert/strict';
import { physicalStreetIndex, streetFrontages } from '../src/world/street-frontage';

const street = { cls: 3, w: 6, first: 6, last: 6, pc: [0, 0, 45, 0, 55, 10, 55, 40] };
const frontage = streetFrontages([street]);
const row = frontage(21, 9)!;
assert.deepEqual([row.s, row.l, row.side, row.half, row.angle], [21, 0, 1, 3, 0], 'street-facing setback');
assert.equal(frontage(65, 25)!.angle, Math.PI / 2);
assert.equal(frontage(16, 40), undefined, 'unrelated road does not orient the block');
assert.equal(streetFrontages([{ ...street, cls: 4 }])(21, 9), undefined, 'pedestrian path is not a traffic frontage');

const index = physicalStreetIndex([street], (s, l) => ({ x: s, z: l + Math.sin(s / 20) * 10 }));
const z = Math.sin(33 / 20) * 10;
assert.equal(index.intersectsBuilding(33, z, 7, 3, .2), true, 'blocks connected road beyond crossing zone');
assert.equal(index.intersectsBuilding(33, z + 8, 7, 3, .2), false, 'leaves usable space for roadside house');
assert.equal(index.intersectsBuilding(55, 30 + Math.sin(55 / 20) * 10, 4, 12, .1), true, 'detects the opposite approach');
console.log('Road clearance and frontage regression checks passed.');
