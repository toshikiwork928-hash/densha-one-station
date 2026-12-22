import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { hamaderaPlatformSide, hamaderaTracks } from '../src/route/hamadera-layout';
import { applyService, playerPathLat, seaSideOf } from '../src/route/service';

const tods = ['morning', 'noon', 'evening', 'night'] as const;
let variants = 0, playerStops = 0, parkStops = 0;
let playerDoorSidesDifferent = 0;
for (const template of Object.values(ROUTES)) {
  for (const tod of tods) for (const { id } of template.services ?? []) {
    const route = structuredClone(template);
    route.timeOfDay = tod;
    applyService(route, id);
    variants++;
    for (const sta of route.stations) {
      if (!sta.pass) {
        assert(['L', 'R'].includes(sta.platform.side), [route.id, tod, id, sta.name].join('/'));
        playerStops++;
      }
      if (sta.layout !== 'hamadera') continue;
      const [izumi, sakai] = hamaderaTracks(route, sta);
      const ownIsland = seaSideOf(route) === 1;
      const own = ownIsland ? izumi : sakai;
      const opp = ownIsland ? sakai : izumi;
      const caseId = [route.id, tod, id, sta.name].join('/');
      // The playable Wakayama-bound train uses the island platform (right on its
      // siding); the Namba-bound train uses the outside face (left on its siding).
      // Route IDs use the historical naming convention: shiokaze-up is Wakayama-bound.
      assert.equal(hamaderaPlatformSide(route, sta, own.outer, 1), ownIsland ? 'R' : 'L', caseId);
      assert.equal(hamaderaPlatformSide(route, sta, opp.outer, -1), ownIsland ? 'L' : 'R', caseId);
      assert.equal(hamaderaPlatformSide(route, sta, izumi.main, ownIsland ? 1 : -1), 'L', caseId);
      assert.equal(hamaderaPlatformSide(route, sta, sakai.main, ownIsland ? -1 : 1), null, caseId);
      if (!sta.pass) {
        // Sample the whole consist, including the screenshot's +13.71 m stop.
        for (const overshoot of [-14, 0, 13.71]) for (const fraction of [.05, .5, .95]) {
          const s = sta.stopS + overshoot - route.trainLength * fraction;
          const lat = route.tracks[0] + playerPathLat(route, s);
          assert.equal(lat, sta.enterLoop ? own.outer : own.main, caseId);
          assert.equal(sta.platform.side, hamaderaPlatformSide(route, sta, lat, 1), caseId);
        }
        const old = sta.enterLoop ? (sta.loop?.outside ? (sta.loop.lat < 0 ? "L" : "R") : "R") : "L";
        if (old !== sta.platform.side) playerDoorSidesDifferent++;
        parkStops++;
      }
    }
  }
}
assert(variants && parkStops);
console.log({ routeDirections: Object.keys(ROUTES).length, variants, playerStops, parkStops, playerDoorSidesDifferent });

// Exercise the production opposing-traffic paths, including the real 4302
// semi-express and the Namba-bound local whose old generic "siding = right" was wrong.
Object.assign(globalThis, { document: { createElement: () => ({
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
}) } });
const { counterTimetableDoorSide, createCounterTraffic } = await import('../src/world/oncoming-timetable');
let counterLocal = 0, counterSemi = 0, counterDoorSidesDifferent = 0;
const counterChanges = new Map<string,number>();
for (const route of Object.values(ROUTES)) for (const tod of tods) {
  if (!route.stations.some(s => s.layout === 'hamadera')) continue;
  const traffic = createCounterTraffic(route, tod, () => ({ cars: 4, carLen: 20, kmh: 90, lat: 4, gap: .8, kind: 'commuter-old' }));
  for (const train of traffic.trains) for (const p of train.plan.points) {
    if (!p.stop || p.station == null || (train.code !== 'L' && train.plan.id !== '4302')) continue;
    const sta = route.stations[p.station];
    if (sta.layout !== 'hamadera') continue;
    const expected = seaSideOf(route) === 1 ? 'L' : 'R';
    for (const ratio of [.1,.5,.9]) {
      const lat = traffic.laneAt(train, p.s + train.length * ratio);
      assert.equal(counterTimetableDoorSide(route, sta, lat, train.paths.some(path => path.station === p.station && path.zone)), expected, [route.id, tod, train.plan.id].join('/'));
    }
    if (expected !== "R") {
      counterDoorSidesDifferent++;
      counterChanges.set(route.id, 1 + (counterChanges.get(route.id) ?? 0));
    }
    if (train.code === 'L') counterLocal++;
    else counterSemi++;
  }
}
assert(counterLocal > 0 && counterSemi > 0);
assert.equal(playerDoorSidesDifferent, 0);
assert(counterDoorSidesDifferent > 0);
console.log({ counterLocal, counterSemi, counterDoorSidesDifferent, counterChanges: Object.fromEntries(counterChanges) });
