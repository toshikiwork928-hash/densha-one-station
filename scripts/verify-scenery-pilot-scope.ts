import assert from 'node:assert/strict';
import { LINES, ROUTES, sectionOf } from '../src/route';
import { preferredScenery, supportsSceneryPilot } from '../src/render/scenery-pilot-switch';

const enabled = Object.keys(ROUTES).filter(supportsSceneryPilot).sort();
assert.deepEqual(enabled, ['namba', 'namba-up', 'shiokaze', 'shiokaze-up']);
for (const routeId of enabled) {
  assert.equal(sectionOf(routeId)?.id, routeId.startsWith('namba') ? 'sakai-namba' : 'izumiotsu-sakai');
}
for (const routeId of LINES.flatMap(line => line.dirs.map(d => d.id))) {
  if (!enabled.includes(routeId)) assert.equal(supportsSceneryPilot(routeId), false, routeId);
}
assert.equal(supportsSceneryPilot(''), false);
console.log(`pilot enabled for ${enabled.length} standalone directions, legacy for all other ${Object.keys(ROUTES).length - enabled.length} routes`);

assert.equal(preferredScenery(null,null),true);
assert.equal(preferredScenery(null,'legacy'),false);
assert.equal(preferredScenery('pilot','legacy'),true);
assert.equal(preferredScenery('legacy','pilot'),false);
assert.equal(preferredScenery('invalid','legacy'),false);
