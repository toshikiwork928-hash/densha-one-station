// Clock-accelerated full gameplay, not screenshots or manual play. No position jumps.
import { createState, stagesOf } from '../src/game/state';
import { createGame } from '../src/game/loop';
import { createTrainEnv } from '../src/sim/train';
import { EventBus } from '../src/core/events';
import { ROUTES } from '../src/route';
import { selectableServices } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { attachAutodrive } from '../src/debug/autodrive';
import type { GameContext } from '../src/core/context';
import type { Route, TimeOfDay } from '../src/route/types';
import { writeFileSync } from 'node:fs';

const ids = process.env.QA_ROUTES?.split(',') ?? Object.keys(ROUTES);
(globalThis as any).window = {};
const dt = Number(process.env.QA_DT ?? 0.05);
if (!(dt > 0 && dt <= 0.1)) throw Error('QA_DT must be in (0, .1]');
const rows = [];
for (const id of ids) {
  const choice = [];
  for (const time of ['noon', 'evening', 'night', 'morning'] as TimeOfDay[]) {
    const services = selectableServices(ROUTES[id], time).map((s) => s.id);
    if (!services.length) services.push('local');
    for (const service of services) {
      if (process.env.QA_TIME && process.env.QA_TIME !== time) continue;
      if (process.env.QA_SERVICE && service !== process.env.QA_SERVICE) continue;
      const route = structuredClone(ROUTES[id]);
      route.timeOfDay = time;
      createState(route, { service, stageId: 'all', mode: 'normal', vehicles: {} });
      for (const s of stagesOf(route)) {
        choice.push({ time, service, stageId: s.id, spans: s.to - s.from });
      }
    }
  }
  const best = choice.sort((a, b) => b.spans - a.spans)[0];
  if (!best) throw Error('No stage: ' + id);
  const route: Route = structuredClone(ROUTES[id]);
  route.timeOfDay = best.time;
  const state = createState(route, { service: best.service, stageId: best.stageId, mode: 'normal', vehicles: {} });
  const ctx = {
    route,
    state,
    track: buildTrack(route),
    events: new EventBus(),
    trainEnv: createTrainEnv(),
    envState: { timeOfDay: best.time },
    assetsReady: true,
    cameraMode: 'cab',
  } as GameContext;
  const game = createGame(ctx);
  attachAutodrive(ctx, () => {});
  const qa = (window as any).__qa;
  const start = state.train.s,
    end = route.stations[state.endIndex].stopS;
  let maxKmh = 0,
    updates = 0,
    notches = 0;
  ctx.events.on('notch', () => notches++);
  ctx.actions.startOrRetry();
  let lastS = start;
  while (updates < 7200 / dt && state.state !== 'result') {
    qa.hook();
    game.update(dt);
    updates++;
    maxKmh = Math.max(maxKmh, state.train.v * 3.6);
    if (!Number.isFinite(state.train.s) || Math.abs(state.train.s - lastS) > dt * 40)
      throw Error('Discontinuity: ' + id + ' ' + state.train.s);
    lastS = state.train.s;
  }
  const calls = state.stops.map((j) => [route.stations[j.index].name, j.kind, +j.err.toFixed(1)]);
  const passes = state.passes.map((p) => route.stations[p.index].name);
  const ok =
    state.state === 'result' &&
    state.stops.at(-1)?.kind === 'stop' &&
    state.stops.at(-1)?.index === state.endIndex &&
    state.stops.length + passes.length === state.endIndex - state.fromIndex;
  const row = {
    id,
    ...best,
    from: route.stations[state.fromIndex].name,
    to: route.stations[state.endIndex].name,
    full: best.spans === route.stations.length - 1,
    distance: end - start,
    endError: state.train.s - end,
    maxKmh: +maxKmh.toFixed(1),
    dt,
    updates,
    notches,
    calls,
    passes,
    penalties: state.penalties,
    ok,
  };
  console.log(JSON.stringify(row));
  rows.push(row);
  if (!ok) process.exitCode = 1;
  if (process.env.QA_OUT) writeFileSync(process.env.QA_OUT, JSON.stringify(rows, null, 2));
}
