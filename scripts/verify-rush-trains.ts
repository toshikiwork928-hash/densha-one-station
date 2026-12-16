// 平日の1717・4302。公開されているのは分まで。秒数はダイヤ生成時に配分する。
// 参照: docs/weekday-rush.md。npm run verify:real-diagram から実行。
import assert from 'node:assert/strict';
import { createState, departureTime, stagesOf } from '../src/game/state';
import { departureAt } from '../src/audio/platform-text';
import { ROUTES, lineOf } from '../src/route';
import { courseMenu } from '../src/route/course-menu';
import { playerVehicleOptions } from '../src/route/player-vehicles';
import { realDayOf, realTrainFor } from '../src/route/real-diagram';
import { carsOf, customPlatformSide, playerPathLat, profileLat } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { scheduledOvertakes } from '../src/world/scheduled-overtakes';

// 始発時刻からの分。1つめが着、2つめが発（同じ分なら省略）。
type Call = [name: string, arrival: number, departure?: number];
const express: Call[] = [
  ['なんば', 0], ['新今宮', 2], ['天下茶屋', 4], ['堺', 10, 11], ['羽衣', 15, 16],
  ['泉大津', 20], ['岸和田', 25], ['貝塚', 28], ['泉佐野', 34, 35], ['尾崎', 43, 44],
  ['みさき公園', 51, 52], ['和歌山大学前', 58], ['和歌山市', 64],
];
const semi: Call[] = [
  ['春木', 0], ['忠岡', 2], ['泉大津', 5, 8], ['松ノ浜', 10], ['北助松', 11, 12],
  ['高石', 14, 19], ['羽衣', 22], ['浜寺公園', 24, 27], ['諏訪ノ森', 29], ['石津川', 31],
  ['湊', 33], ['堺', 35, 36], ['天下茶屋', 41, 42], ['新今宮', 44], ['なんば', 47],
];
const line = lineOf('kishiwada-namba')!;
for (const tod of ['morning', 'noon', 'evening', 'night'] as const) {
  const menu = courseMenu(line, tod);
  assert.deepEqual(menu.directions('semiExpress').map(d => d.id), tod === 'morning' ? ['kishiwada-namba'] : []);
}

for (const [no, service, tod, start, calls, count] of [
  ['1717', 'express', 'evening', 18 * 60 + 2, express, 10],
  ['4302', 'semiExpress', 'morning', 7 * 60 + 5, semi, 1],
] as const) {
  const seen = new Set<string>();
  let courses = 0;
  for (const source of Object.values(ROUTES)) {
    const train = realDayOf(source, tod)?.trains.find(t => t.no === no);
    if (!train) continue;
    courses++;
    const r = structuredClone(source);
    r.timeOfDay = tod;
    const ix = (name: string) => r.stations.findIndex(s => s.name === name);
    const a = ix(train.from), z = ix(train.end);
    const sel = { stageId: 'all', service, vehicles: {}, mode: 'normal' as const };
    createState(r, { ...sel });
    const stage = stagesOf(r).find(stage => stage.from === a && stage.to === z);
    assert(stage, r.id + ' ' + train.from + ' → ' + train.end);
    const state = createState(r, { ...sel, stageId: stage.id });
    assert.equal(train.svc, service);
    assert.equal(train.origin, calls[0][0]);
    assert.equal(train.to, calls.at(-1)![0]);
    assert.equal(state.fromIndex, a);
    assert.equal(state.endIndex, z);
    assert.equal(state.t + r.startClock, train.start);
    const inside = calls.filter(([name]) => ix(name) >= a && ix(name) <= z);
    assert.deepEqual(r.stations.slice(a, z + 1).filter(s => !s.pass).map(s => s.name), inside.map(row => row[0]));
    for (const [name, arr, dep = arr] of inside) {
      const i = ix(name);
      seen.add(name);
      if (i > a) assert.equal(Math.floor((r.startClock + r.stations[i].scheduledArrival) / 60), start + arr, r.id + ' ' + name + '着');
      if (i < z) {
        assert.equal(Math.floor((r.startClock + departureTime(r, i)) / 60), start + dep, r.id + ' ' + name + '発');
        assert.equal(realTrainFor(r, service, i, z)?.no, no);
      }
    }
    if (no !== '4302') continue;
    const svc = r.services!.find(v => v.id === service)!;
    assert.equal(state.train.s, r.stations[a].stopS);
    assert.equal(r.stations[z].stopS - state.train.s, 23700);
    assert.equal(r.startClock + state.t, 25500);
    assert.equal(r.startClock + r.stations[z].scheduledArrival, 28320);
    assert.equal(realTrainFor(r, service, 0, z), null, '岸和田始発にしない');
    assert.match(departureAt(r.stations[a]), /^3番/);
    assert.equal(r.stations[a].platform.side, 'R');
    assert.equal(customPlatformSide(r.stations[a], playerPathLat(r, state.train.s)), 'R');
    assert.equal(svc.cars, 6);
    for (const kind of playerVehicleOptions(svc, svc.kind, r).kinds) {
      const forms = playerVehicleOptions(svc, kind, r).formations;
      assert(forms.length && forms.every(f => carsOf(f) <= 6));
    }
    const track = buildTrack(r);
    const bay = r.extraTracks!.find(t => t.id === 'haruki-3')!;
    const rear = state.train.s - r.trainLength;
    assert(rear - bay.bumpers![0] >= 9.99 && rear >= r.stations[a].platform.from);
    assert.equal(track.pathLat(state.train.s), -9.2);
    for (let q = rear; q <= bay.to; q += .5) assert.equal(track.pathLat(q), profileLat(bay.lat, q));
    assert.equal(track.pathLat(bay.to), 0);
    assert.equal(track.limitAt(bay.to + r.trainLength - 1), 45);
    assert.equal(r.signals!.filter(g => g.s > r.stations[a].platform.to && g.s <= bay.lat[1][0]).length, 1);
    const encounters = scheduledOvertakes(r, train, svc, a, z).map(p => p.encounter);
    assert.deepEqual(encounters.map(e => [
      e.station, e.no, e.code, e.arrival === e.departure ? '通過' : '停車',
    ]), [
      ['泉大津', '1702', 'E急行', '停車'],
      ['高石', '0202', 'Rb', '通過'],
      ['高石', '3808', 'E区急', '通過'],
      ['浜寺公園', '2108', 'A', '通過'],
    ]);
    const connection = encounters[0];
    assert.deepEqual([connection.arrival, connection.departure].map(t => Math.floor(t / 60)), [7 * 60 + 11, 7 * 60 + 12]);
    assert.equal(connection.departure % 60, 25, '急行1702の既存発車秒は変更しない');
    createState(r, { ...sel, service: 'local' });
    assert.equal(r.stations[a].mainTrack, '2番線');
    assert.equal(track.pathLat(r.stations[a].stopS), 0);
    assert.equal(r.stations[a].platform.side, 'L');
  }
  assert.equal(courses, count);
  assert.deepEqual(seen, new Set(calls.map(row => row[0])));
}
console.log('Weekday 1717 / 4302: station calls, clocks, Haruki bay, formations and scheduled overtakes OK');
