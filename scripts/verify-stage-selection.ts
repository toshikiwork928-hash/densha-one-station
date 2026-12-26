// 選択画面の全方向・種別・時間帯について、同一列車で乗り通せる全ペアと実際の初期状態を照合。
import assert from 'node:assert/strict';
import './verify-dispatch';
import './verify-timed-waits';
import { LINES, ROUTES } from '../src/route';
import { courseMenu } from '../src/route/course-menu';
import { realDayOf, realTrainFor } from '../src/route/real-diagram';
import { serviceOf } from '../src/route/service';
import { createState, departureTime, findStage, isFinalStop, nextStopIndex, presetStagesOf, stagesOf } from '../src/game/state';
import { terminalSpeedLimit } from '../src/game/terminal-ats';
import { waitsAt } from '../src/game/overtake';
import { isTerminus } from '../src/audio/announce-text';

const seen = new Set<string>();
let choices = 0, pairs = 0, presets = 0, fromWait = 0, toWait = 0, single = 0, partial = 0, passed = 0;
const byLine: Record<string,number> = {};
for (const line of LINES) for (const tod of ['morning', 'noon', 'evening', 'night'] as const) {
  const menu = courseMenu(line, tod);
  for (const { id: service } of menu.services) for (const { id } of menu.directions(service)) {
    seen.add(id); choices++;
    const route = structuredClone(ROUTES[id]);
    route.timeOfDay = tod;
    const key = [id, tod, service].join('/');
    const start = (stageId: string) => createState(route, { routeId: id, service, mode: 'normal', stageId, vehicles: {} });
    const whole = start('all');
    const day = realDayOf(route);
    const spec = serviceOf(route, service)!;
    const useReal = !!day && !(route.lineId === 'airport' && service === 'local');
    const expected: string[] = [];
    for (const from of spec.stops) for (const to of spec.stops) {
      if (from >= to) continue;
      if (useReal && !realTrainFor(route, service, from, to)) continue;
      expected.push(`${from}-${to}`);
    }
    const stages = stagesOf(route);
    assert(expected.length > 0, key);
    assert.deepEqual(stages.map(s => `${s.from}-${s.to}`).sort(), expected.sort(), key);
    assert.equal(new Set(stages.map(s => s.id)).size, stages.length, key);
    assert.deepEqual([whole.fromIndex,whole.endIndex], [stages.at(-1)!.from,stages.at(-1)!.to], key);
    assert.ok(!stages.some(s => s.from < whole.fromIndex || s.to > whole.endIndex), key);
    const reference = route.stations.map((s,i) => ({
      arrival: route.startClock + s.scheduledArrival, departure: route.startClock + departureTime(route,i),
      lane: s.enterLoop, track: s.mainTrack, side: s.platform.side, stopS: s.stopS,
      limit: terminalSpeedLimit(route, i, s.stopS - 50), waits: waitsAt(route, spec, i).map(x => x.id),
    }));
    const destination = spec.destination;
    const recommendations = presetStagesOf(route);
    for (const p of recommendations) {
      const actual = findStage(route, p.id, stages);
      assert.deepEqual([actual.from,actual.to],[p.from,p.to],key + '/' + p.id);
    }
    presets += recommendations.length;
    for (const stage of stages) {
      const {from,to} = stage;
      const tag = key + '/' + stage.id;
      const state = start(stage.id);
      const selected = serviceOf(route, service)!;
      const train = realTrainFor(route, service, from, to);
      const stops = selected.stops.filter(n => n >= from && n <= to);
      assert.deepEqual([state.sel.service,state.fromIndex,state.endIndex], [service,from,to], tag);
      assert.equal(state.train.s, from ? reference[from].stopS : route.startS, tag);
      assert.equal(state.target, stops[1], tag);
      assert.equal(state.t, departureTime(route,from), tag);
      assert.deepEqual(state.timedWaits, whole.timedWaits.filter(w => w.index >= from && w.index < to),tag);
      assert.equal(selected.destination, train?.to ?? destination, tag);
      assert(!isTerminus(route,from,selected), tag);
      assert.equal(route.stations[from].pass ?? false,false,tag);
      assert.equal(route.stations[to].pass ?? false,false,tag);
      if (train) {
        const name = route.stations[from].name;
        assert.ok(name === train.from || train.dep[name] != null, tag + '/' + name);
        assert.equal(route.startClock + state.t, train.start + (train.dep[name] ?? 0), tag + '/' + name);
      }
      let departure = state.t;
      for (let i = from; i <= to; i++) {
        const s = route.stations[i], ref = reference[i];
        assert.equal(s.stopS,ref.stopS,tag);
        assert.equal(s.mainTrack,ref.track,tag);
        assert.equal(s.platform.side,ref.side,tag);
        assert.equal(s.enterLoop,ref.lane,tag);
        assert.equal(terminalSpeedLimit(route,i,s.stopS - 50),ref.limit,tag);
        assert.deepEqual(waitsAt(route,selected,i).map(x => x.id),ref.waits,tag);
        // 高野線は実際に運転する短縮距離へ換算し、選択した駅に実発車時計を合わせる。
        if (line.id !== 'mountain') {
          assert.equal(route.startClock + s.scheduledArrival, ref.arrival, tag);
          assert.equal(route.startClock + departureTime(route,i), ref.departure, tag);
        }
        if (i > from) {
          assert.ok(s.scheduledArrival > departure, tag + '/' + s.name + ': 時刻逆転');
          departure = s.pass ? s.scheduledArrival : departureTime(route,i);
        }
        if (s.pass) { passed++; continue; }
        assert.equal(isFinalStop(route,i,state), i===to, tag);
        if (i < to) assert.equal(nextStopIndex(route,i),stops[stops.indexOf(i)+1],tag);
      }
      if (reference[from].waits.length) fromWait++;
      if (reference[to].waits.length) toWait++;
      if (stops.length === 2) single++;
      if (from > whole.fromIndex && to < whole.endIndex) partial++;
      pairs++; byLine[line.id] = (byLine[line.id] ?? 0)+1;
    }
  }
}
assert.equal(seen.size,new Set(LINES.flatMap(l=>l.dirs.map(d=>d.id))).size);
assert.ok(single && partial && passed && fromWait && toWait && pairs > presets);
console.log(JSON.stringify({directions:seen.size, choices, pairs, presets, single, partial, fromWait, toWait, passed, byLine}));
