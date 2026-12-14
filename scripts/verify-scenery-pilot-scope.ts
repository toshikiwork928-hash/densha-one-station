import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
import { preferredScenery, supportsSceneryPilot } from '../src/render/scenery-pilot-switch';

const ids = Object.keys(ROUTES).sort();
assert.deepEqual(ids.filter(supportsSceneryPilot), ids);
for (const routeId of LINES.flatMap(line => line.dirs.map(d => d.id))) {
  assert.equal(supportsSceneryPilot(routeId), true, routeId);
}
assert.equal(supportsSceneryPilot(''), false);
assert.equal(supportsSceneryPilot('toString'), false);
console.log(`improved scenery enabled for all ${ids.length} registered directions; legacy remains selectable`);

assert.equal(preferredScenery(null,null),true);
assert.equal(preferredScenery(null,'legacy'),false);
assert.equal(preferredScenery('pilot','legacy'),true);
assert.equal(preferredScenery('legacy','pilot'),false);
assert.equal(preferredScenery('invalid','legacy'),false);
