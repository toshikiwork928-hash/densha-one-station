import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { applyRealDiagram } from '../src/route/real-diagram';
import { applyService, playerPathLat, profileLat, selectableServices, serviceOf } from '../src/route/service';
import { scheduledConsist } from '../src/route/oncoming-stops';
import { airportJrPath, createJrEncounter, jrCars, JR_CAR_LENGTH, jrMotion, rapidDestination } from '../src/world/airport-jr-plan';

(globalThis as any).document ??= { createElement: () => ({ getContext: () => ({
  createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, fillStyle: '',
}) }) };
const { createCounterTraffic } = await import('../src/world/oncoming-timetable');
const cases: { id:string; time:string; service:string; meet:string; t:number; s:number; clock:number }[] = [];
let routes = 0, samples = 0, passes = 0, missed = 0;
const seen = new Set<string>();
for (const original of Object.values(ROUTES)) {
  if (original.lineId !== 'airport') { assert.equal(airportJrPath(original), undefined, original.id); continue; }
  const path = airportJrPath(original)!;
  assert.ok(path, original.id);
  routes++;
  if (path.toKix) {
    // りんくうタウンから泉佐野へ途中始発する場合や遅れてりんくうに進入する場合。
    // 関空行きはるかの通過直前にコースを始めても、目の前に出現しない。
    const pass = jrMotion(path, 'haruka', 1005).departure;
    const noTraffic = { trains: [], laneAt: () => 4 };
    for (const start of [path.high.stopS, path.high.stopS - 200]) {
      const fromRinku = createJrEncounter(path);
      for (let clock = pass - 10; clock <= pass + 5; clock++)
        assert.equal(fromRinku.update(clock, start, 160, noTraffic), undefined);
    }
  }
  const prefix = path.toKix ? '-down' : '-up';
  for (const track of original.extraTracks!.filter(x => x.id.startsWith('jr-') && x.id.endsWith(prefix))) {
    for (let s = track.from; s <= track.to; s += .5)
      assert.ok(Math.abs(path.lat(s) - profileLat(track.lat, s)) < 1e-6);
  }
  for (const type of ['rapid', 'haruka'] as const) {
    const car = jrMotion(path, type, 1010);
    assert.equal(car.length, (type === 'rapid' ? 4 : 9) * JR_CAR_LENGTH);
    const first = car.at(car.departure)!, last = car.at(car.departure + car.duration)!;
    assert.ok(Math.abs(last.head - (path.low.platform.from + path.low.platform.to - car.length) / 2) < .01);
    assert.ok(Math.abs(last.head + 6900 - first.head) < .01);
    for (const [pose, st] of [[first, path.high], [last, path.low]] as const) {
      assert.ok(pose.head > st.platform.from && pose.head + car.length < st.platform.to);
      assert.equal(pose.v > 1, st.name === 'りんくうタウン' && type === 'haruka');
    }
    for (let n = 1, prev = first; n <= car.duration * 10; n++) {
      const pose = car.at(car.departure + n * .1)!;
      assert.ok(pose.head <= prev.head && (prev.head - pose.head) * 36 < 110);
      assert.ok(Math.abs(pose.v - prev.v) < .1);
      prev = pose;
    }
  }
  for (const time of ['morning','noon','evening','night'] as const) for (const service of selectableServices(original, time)) {
    const route = structuredClone(original); route.timeOfDay = time;
    applyService(route, service.id);
    // 朝下り・夜上りのラピートαは岸和田を通過するので、泉佐野側の停車駅を端点にする。
    const player = applyRealDiagram(route, service.id, service.stops[0], service.stops.at(-1)!);
    assert.ok(player || service.id === 'local', route.id + '/' + time + '/' + service.id);
    const low = route.stations.find(s => s.name === path.low.name)!;
    const high = route.stations.find(s => s.name === path.high.name)!;
    const dep = route.startClock + low.scheduledArrival + (low === route.stations[0] ? 0 : low.dwell ?? 0);
    const arr = route.startClock + high.scheduledArrival;
    const duration = arr - dep;
    assert.ok(duration > 200 && duration < 470, JSON.stringify({route: route.id, dep, arr}));
    const traffic = createCounterTraffic(route, time, (code,k,toNamba) => {
      const { id, ...train } = scheduledConsist(code,k,toNamba);
      return { ...train, dest:serviceOf(route,id)?.destination, kind:train.kind!, cars:train.cars! };
    }, service.id);
    const actor = createJrEncounter(path);
    let meet = '', lastDistance = Infinity, state = '', firstSeen = 0;
    for (let t = -100; t <= duration + 15; t += .5) {
      const clock = dep + t, progress = Math.max(0, Math.min(duration, t));
      // Actual Nankai AI and scheduled endpoints, synthetic player cruise with 35 s start/brake.
      const x = progress < 35 ? progress ** 2 / 70 : progress > duration - 35 ?
        duration - 35 - (duration - progress) ** 2 / 70 : progress - 17.5;
      const ps = low.stopS + x * (high.stopS - low.stopS) / (duration - 35);
      traffic.update(clock, ps);
      const pose = actor.update(clock, ps, route.trainLength, traffic);
      if (!pose) {
        if (state && lastDistance > -500 - route.trainLength + 35)
          throw new Error('JR dropped in sight: ' + [route.id, time, service.id, t, state, lastDistance].join(','));
        state = ''; continue;
      }
      if (!state) firstSeen = pose.head - ps;
      state = pose.type + '-' + pose.anchor;
      lastDistance = pose.tail - ps;
      for (let j = 0; j < jrCars(pose.type); j++) for (const d of [2.85, JR_CAR_LENGTH - 2.85]) {
        const s = pose.head + j * JR_CAR_LENGTH + d;
        assert.ok(s >= path.from && s <= path.to);
        if (s >= ps - route.trainLength - 20 && s <= ps + 20)
          assert.ok(Math.abs(path.lat(s) - playerPathLat(route, s)) > 3.4);
        for (const train of traffic.trains) if (train.active && train.head < s + 300 && train.head + train.length > s - 300)
          assert.ok(Math.abs(path.lat(s) - traffic.laneAt(train, s)) > 3.4);
        samples++;
      }
      if (!meet && ps >= pose.head && ps <= pose.tail && pose.v > 1) {
        meet = state; passes++;
        seen.add([route.id, pose.type].join('/'));
        assert.ok(firstSeen > 2300, 'too close when appearing');
        cases.push({ id:route.id, time, service:service.id, meet, t, s: Math.round(ps), clock });
      }
    }
    if (!meet) missed++;
    actor.reset();
    assert.equal(actor.update(dep, path.gate, route.trainLength, traffic), undefined);
  }
}
console.log(JSON.stringify({routes, passes, missed, samples, cases, seen:[...seen]}, null, 2));
assert.equal(routes, 6);
for (const route of Object.values(ROUTES).filter(r => r.lineId === 'airport'))
  assert.ok([...seen].some(x => x.startsWith(route.id + '/')), route.id);
assert.ok([...seen].some(x => x.endsWith('/haruka')) && [...seen].some(x => x.endsWith('/rapid')));
// docs/spec-airport.md で案内している3つのプレイ例。
for (const [id, time, meet] of [
  ['airport', 'noon', 'rapid-1033'], ['airport', 'evening', 'haruka-1816'], ['airport-up', 'night', 'rapid-2115'],
]) {
  const c = cases.find(row => row.id === id && row.time === time && row.service === 'airport');
  assert.equal(c?.meet, meet, id + '/' + time);
}
assert.equal(rapidDestination(true, 2115), '関西空港');
assert.equal(rapidDestination(false, 1033), '大阪方面');
assert.equal(rapidDestination(false, 2209), '天王寺');
