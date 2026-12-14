import assert from 'node:assert/strict';
import type { GameContext } from '../src/core/context';
import { fmtClock } from '../src/core/dom';
import { createState, departureTime } from '../src/game/state';
import { namba, nambaUp } from '../src/route/routes/namba';
import { shiokaze, shiokazeUp } from '../src/route/routes/shiokaze';
import { destOf } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { departureBoardInfo, facesSelectedTrack } from '../src/world/station-departure-board';
for (const source of [namba,nambaUp,shiokaze,shiokazeUp]) {
  for (const id of ['local','express'] as const) {
    const route = structuredClone(source), state = createState(route,{stageId:'all',service:id,mode:'normal',vehicles:{}});
    const track = buildTrack(route), service = route.services?.find(s=>s.id===state.sel.service);
    const ctx = {route,state,service,track} as GameContext;
    for (let i=0;i<route.stations.length;i++) {
      const st = route.stations[i], got=departureBoardInfo(ctx,st.name);
      if (st.pass || i<state.fromIndex || i>=state.endIndex) { assert.equal(got,undefined);continue; }
      assert.equal(got?.clock, fmtClock(route.startClock + departureTime(route,i)).split(':').slice(0,2).join(':'));
      assert.equal(got?.destination, destOf(route,service));
      assert.equal(got?.track,(st.enterLoop ? st.loopTrack : st.mainTrack) ?? '');
      const face = st.platform.side==='L'?1:-1, lane=track.pathLat(st.stopS);
      assert(facesSelectedTrack(ctx,st.name,st.stopS,lane-face*1.6,face));
      assert(!facesSelectedTrack(ctx,st.name,st.stopS,lane-face*1.6,-face));
      assert(!facesSelectedTrack(ctx,st.name,st.stopS,lane-face*5,face));
      state.state='run';state.target=i+1;assert.equal(departureBoardInfo(ctx,st.name),undefined);
      state.state='title';
    }
  }
}
console.log('Departure boards: selected-platform, timetable, destination, no claims on passing or finished stops.');
