import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
import { enableImprovedScenery, supportsSceneryPilot } from '../src/render/scenery-pilot-switch';

const ids = Object.keys(ROUTES).sort();
assert.deepEqual(ids.filter(supportsSceneryPilot), ids);
for (const routeId of LINES.flatMap(line => line.dirs.map(d => d.id))) {
  assert.equal(supportsSceneryPilot(routeId), true, routeId);
}
assert.equal(supportsSceneryPilot(''), false);
assert.equal(supportsSceneryPilot('toString'), false);

const enabled: boolean[] = [];
for (const id of ids) enableImprovedScenery(id, [{ setEnabled: value => enabled.push(value) }]);
enableImprovedScenery('toString', [{ setEnabled: value => enabled.push(value) }]);
assert.deepEqual(enabled, ids.map(() => true));
console.log(`improved scenery enabled for all ${ids.length} registered directions`);
