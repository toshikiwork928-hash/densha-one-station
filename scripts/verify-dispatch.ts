import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
import { dispatchMenu } from '../src/route/dispatch';
import { dispatchSelection } from '../src/game/dispatch-selection';
import { realTrainFor } from '../src/route/real-diagram';
import { selectableServices } from '../src/route/service';
import { createState, departureTime, stagesOf } from '../src/game/state';

const registry = Object.keys(ROUTES);
assert.equal(registry.length, 31); // 旧29（非メニューの桜ヶ丘を含む）+ 北側上下
assert.ok(ROUTES.sakuragaoka);
// 堺〜泉大津を含むコースでは、浜寺の橋と踏切の相対位置・向きが同じ。
for (const route of Object.values(ROUTES)) {
  const names = route.stations.map(s => s.name);
  if (!names.includes('諏訪ノ森') || !names.includes('浜寺公園')) continue;
  const mark = route.coastalLandmarks?.find(m => m.kind === 'tram-overpass');
  const crossing = route.crossings?.find(c => c.id.endsWith('hamadera-road'));
  assert(mark && crossing, route.id);
  assert.equal(!!mark.reversed, names.indexOf('諏訪ノ森') < names.indexOf('浜寺公園'), route.id);
  assert.equal(Math.round((crossing.s - mark.s) * (mark.reversed ? -1 : 1)), 157, route.id);
}
let oldPairs = 0, pairs = 0, choices = 0;
for (const line of LINES) for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
  const covered = new Set<string>();
  for (const dir of line.dirs) {
    const menu = dispatchMenu(line, time, dir.id);
    assert.equal(menu.current.label, dir.label);
    assert.equal(menu.directions.length, 2);
    assert.equal(menu.sections?.length ?? 0, line.id === 'shiokaze' ? 2 : line.id === 'airport' ? 1 : 0);
    const base = structuredClone(ROUTES[dir.id]);
    base.timeOfDay = time;
    for (const { id: service } of selectableServices(base)) {
      const tag = [dir.id, time, service].join('/');
      const selection = { routeId: dir.id, stageId: 'all', service, mode: 'normal' as const, vehicles: {} };
      createState(base, structuredClone(selection));
      const oldStages = stagesOf(base);
      const source = menu.preferred(service);
      assert(menu.services.some(s => s.id === service), tag);
      assert.equal(source.label, dir.label, tag);
      const r = structuredClone(ROUTES[source.id]);
      r.timeOfDay = time;
      const mapped = dispatchSelection(line, time, selection);
      const state = createState(r, mapped);
      assert.equal(state.sel.service, service, tag);
      assert.equal(state.sel.routeId, source.id, tag);
      const stages = stagesOf(r);
      const names = r.stations.map(s => s.name);
      const index = (i: number) => names.indexOf(base.stations[i].name);
      assert.deepEqual([state.fromIndex, state.endIndex], [index(oldStages.at(-1)!.from), index(oldStages.at(-1)!.to)], tag);
      const valid = new Set(stages.map(s => s.from + '-' + s.to));
      for (const {from, to} of oldStages) {
        const a = index(from), b = index(to);
        assert(valid.has(a + '-' + b), tag + '/' + base.stations[from].name + '-' + base.stations[to].name);
        const old = realTrainFor(base, service, from, to);
        if (old) {
          const train = realTrainFor(r, service, a, b)!;
          assert.equal(train.no, old.no, tag);
          assert.equal(r.startClock + departureTime(r, a), base.startClock + departureTime(base, from), tag);
          assert.equal(r.startClock + r.stations[b].scheduledArrival, base.startClock + base.stations[to].scheduledArrival, tag);
        }
        if (!['izumisano-namba','namba-izumisano'].includes(dir.id)) oldPairs++;
      }
      if (covered.has(source.id + service)) continue;
      covered.add(source.id + service);
      choices++;
      if (line.id === 'shiokaze') assert(!(names.includes('なんば') && names.includes('みさき公園')), tag);
      for (const {from, to} of stages) {
        const train = realTrainFor(r, service, from, to);
        if (line.id !== 'mountain' && !(line.id === 'airport' && service === 'local')) {
          assert(train, tag);
          assert(train.from === names[from] || names[from] in train.dep, tag);
          assert(train.end === names[to] || names[to] in train.dep, tag);
        }
        pairs++;
      }
    }
  }
}
console.log({oldPairs, choices, pairs});
