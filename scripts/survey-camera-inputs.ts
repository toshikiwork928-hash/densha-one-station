/** Reproducible QA inputs, not screenshot coverage. UI station pairs only. */
import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
import { dispatchMenu } from '../src/route/dispatch';
import { createState, departureTime, stagesOf, type Selection } from '../src/game/state';
import { realTrainFor } from '../src/route/real-diagram';

const requested = new Set<string>();
const times = ['noon','morning','evening','night'] as const;
type Shot = {
  key: string; line: string; time: typeof times[number]; weather: 'clear';
  sel: Selection; train: string | null; depart: number; sample: number[]; rank: number;
};
const choices = new Map<string,Shot>();
const tested = new Set<string>();
for (const line of LINES) for (const dir of line.dirs) {
  const stations = ROUTES[dir.id].stations;
  stations.slice(1).forEach((s,i) => requested.add(stations[i].name+'→'+s.name));
  for (const time of times) {
    const menu = dispatchMenu(line,time,dir.id);
    for (const {id:service} of menu.services) {
      const source = menu.preferred(service), tag = [time,source.id,service].join('/');
      if (tested.has(tag)) continue;
      tested.add(tag);
      const r = structuredClone(ROUTES[source.id]);
      r.timeOfDay = time;
      const selection: Selection = {routeId:r.id,stageId:'all',service,mode:'normal',vehicles:{}};
      createState(r,structuredClone(selection));
      for (const {from,to} of stagesOf(r)) {
        if (to!==from+1) continue;
        const a=r.stations[from], b=r.stations[to], key=a.name+'→'+b.name;
        const run=realTrainFor(r,service,from,to);
        // Prefer local trains and keep the first matching time of day.
        const rank=(service==='local'?0:2)+(run?0:1);
        if ((choices.get(key)?.rank??99)<=rank) continue;
        const sel={...selection,stageId:from+'-'+to};
        const clone=structuredClone(ROUTES[r.id]);
        clone.timeOfDay=time;
        const state=createState(clone,structuredClone(sel));
        assert.equal(state.fromIndex,from);
        assert.equal(state.endIndex,to);
        assert.equal(state.sel.service,service);
        const sample=[.17,.5,.85].map(p=>Number((a.stopS+(b.stopS-a.stopS)*p).toFixed(3)));
        choices.set(key,{key,line:line.id,time,weather:'clear',sel,train:run?.no??null,
          depart:r.startClock+departureTime(r,from),sample,rank});
      }
    }
  }
}
assert.equal(requested.size,94);
assert.deepEqual(new Set(choices.keys()),requested);
console.log(JSON.stringify([...choices.values()],null,1));
