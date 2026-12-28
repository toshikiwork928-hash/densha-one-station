import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { createState, departureTime, stagesOf } from '../src/game/state';
import { realTrainFor } from '../src/route/real-diagram';
import { loopZone, playerPathLat, stationPassingPaths } from '../src/route/service';
import { encounterMotion, scheduledOvertakes, separatedBodies } from '../src/game/scheduled-overtakes';

const info = new Map([
  ['浜寺公園', ['7005', '関西空港', '18:12', '18:18']],
  ['泉大津', ['6705', 'みさき公園', '18:18', '18:23']],
  ['貝塚', ['6601', '樽井', '18:29', '18:32']],
]);
const hm = (time: number) => `${Math.floor(time / 3600)}:${String(Math.floor(time / 60) % 60).padStart(2,'0')}`;
const stamp = (route: {startClock: number}, sec: number) => hm(route.startClock + sec);
let pairs = 0, northPairs = 0, stops = 0, origins = 0, goals = 0;
const courses = new Set<string>();
for (const original of Object.values(ROUTES)) {
  const copy = structuredClone(original);
  copy.timeOfDay = 'evening';
  const entire = createState(copy, { stageId: 'all', service: 'express', mode: 'normal', vehicles: {} });
  if (realTrainFor(copy, 'express', entire.fromIndex, entire.endIndex)?.no !== '1717') continue;
  const stages = stagesOf(copy);
  for (const stage of stages) {
    const route = structuredClone(original); route.timeOfDay = 'evening';
    const state = createState(route, { stageId: stage.id, service: 'express', mode: 'normal', vehicles: {} });
    const train = realTrainFor(route, 'express', state.fromIndex, state.endIndex)!;
    assert.equal(train.no, '1717');
    const service = route.services!.find(s => s.id === 'express')!;
    const plans = scheduledOvertakes(route, train, service, state.fromIndex, state.endIndex);
    const expected = route.stations.slice(state.fromIndex, state.endIndex + 1).map(s => s.name).filter(n => info.has(n));
    assert.deepEqual(plans.map(p => p.encounter.station), expected, route.id + '/' + stage.id);
    assert.deepEqual(scheduledOvertakes({ ...route, timeOfDay: 'noon' }, train, service, state.fromIndex, state.endIndex), []);
    assert.deepEqual(scheduledOvertakes(route, { ...train, no: '1715' }, service, state.fromIndex, state.endIndex), []);
    assert.deepEqual(scheduledOvertakes(route, train, { ...service, id: 'airport' }, state.fromIndex, state.endIndex), []);
    pairs++;
    if (route.id === 'namba-izumisano') northPairs++;
    for (const p of plans) {
      const { encounter:e, index, lane, stop, length } = p, station = route.stations[index];
      courses.add(route.id); stops++;
      const message = route.id + '/' + stage.id + '/' + e.station;
      assert.deepEqual([e.no,e.dest,hm(e.arrival),hm(e.departure)], info.get(e.station), message);
      assert.equal(p.consist.label, '普通', message);
      assert.equal(p.signalSequence, -1, message + '/描写専用');
      assert.equal(!!station.pass, e.station === '浜寺公園', message);
      assert(p.consist.cars >= 4 && p.consist.cars <= 8, message);
      const paths = stationPassingPaths(route,index)!, player = (s: number) => playerPathLat(route,s);
      assert(loopZone(station), message);
      assert(stop - length >= station.platform.from && stop <= station.platform.to, message);
      for (let s = stop - length; s <= stop; s += 1)
        assert(Math.abs(lane(s) - paths.waiting(s)) < 1e-6 && Math.abs(lane(s) - player(s)) >= 3.4, message + '/副線');
      const arrival = route.startClock + station.scheduledArrival;
      const departure = route.startClock + departureTime(route, index);
      const checkClock = index === state.fromIndex ? departure : arrival;
      const pose = encounterMotion(p, checkClock)!;
      assert(pose && pose.head === stop && pose.doors, message + '/定刻にホームで待つ');
      assert(separatedBodies(pose.head, length, lane, station.stopS, route.trainLength, player), message);
      if (!station.pass && index < state.endIndex) assert(e.departure > departure, message + '/急行が先発');
      if (index === state.fromIndex) origins++;
      if (index === state.endIndex) goals++;
      let prev = -Infinity;
      for (let t = e.arrival - 80; t <= e.departure + 80; t += .5) {
        const m = encounterMotion(p, t)!;
        assert(m && (m.head >= prev), message + '/前向きで連続');
        if (t > e.departure || t < e.arrival) assert.equal(m.doors, false, message + '/移動中に閉扉');
        prev = m.head;
      }
      assert(encounterMotion(p, e.departure + 15)!.head > stop + 75, message + '/待避後も続行');
    }
  }
}
// 本線北側の追加9停車駅から選ぶ36区間と従来の71区間を別々に守る。
assert.equal(pairs - northPairs, 71);
assert.equal(northPairs, 36);
assert(courses.has('namba-izumisano'));
assert.equal(courses.size, 7);
assert(origins > 0 && goals > 0);
console.log({ pairs, stoppedAppearances: stops, origins, goals, courses: [...courses] });

// 準急は設定を変更しない。実ダイヤと描画計画の種別・待避経路を突合。
{
  const route = structuredClone(ROUTES['kishiwada-namba']);
  route.timeOfDay = 'morning';
  const state = createState(route, { service: 'semiExpress', stageId: 'all', mode: 'normal', vehicles: {} });
  const train = realTrainFor(route, 'semiExpress', state.fromIndex, state.endIndex)!;
  const svc = route.services!.find(s => s.id === 'semiExpress')!;
  assert.equal(train.no,'4302');
  assert.equal(stamp(route, departureTime(route,state.fromIndex)), '7:05');
  const checks = scheduledOvertakes(route,train,svc,state.fromIndex,state.endIndex);
  assert.deepEqual(checks.map(p=>[p.encounter.station,p.encounter.no,p.consist.label,p.encounter.arrival === p.encounter.departure]),[
    ['泉大津','1702','急行',false],
    ['高石','0202','特急ラピートβ',true],
    ['高石','3808','区急',true],
    ['浜寺公園','2108','空港急行',true],
  ]);
  for (const p of checks) {
    const station = route.stations[p.index], clocks = state.timedWaits.filter(w => w.index === p.index && w.no === p.encounter.no);
    assert(station.enterLoop && clocks.length === 1 && clocks[0].passing < clocks[0].clear);
    assert.equal(p.lane(p.stop),stationPassingPaths(route,p.index)!.passing(p.stop));
    assert(Math.abs(p.lane(p.stop)-playerPathLat(route,p.stop))>=3.4);
  }
  console.log('4302',checks.map(p=>({station:p.encounter.station, train:p.encounter.no, label:p.consist.label,
    arrival:hm(p.encounter.arrival), departure:hm(p.encounter.departure)})));
}
