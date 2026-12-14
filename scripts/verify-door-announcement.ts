import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { DOOR_WARNING_LEAD } from '../src/core/config';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { createGame } from '../src/game/loop';
import { createState } from '../src/game/state';
import { nambaUp } from '../src/route/routes/namba';
import { buildTrack } from '../src/route/track';
import { createTrainEnv } from '../src/sim/train';

for (const service of ['local','express','airport','limited','southern'] as const) {
  const route = structuredClone(nambaUp);
  const ctx: GameContext = { route, track: buildTrack(route), events: new EventBus(),
    state: createState(route, { stageId: 'all', service, mode: 'normal', vehicles: {} }),
    trainEnv: createTrainEnv(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(),
    renderer: null!, env: null!, rng: createRng(12345), assetsReady: true,
    envState: { timeOfDay:'noon', weather:'clear', intensity:0 }, light:{night:0,tunnel:0}, cameraMode:'cab', actions:null! };
  const game = createGame(ctx);
  const order: string[] = [];
  const times: number[] = [];
  ctx.events.on('doorWarning', () => { assert.equal(ctx.state.doors, 'open'); order.push('warn'); times.push(ctx.state.t); });
  ctx.events.on('doorClose', () => { assert.equal(ctx.state.doors, 'closing'); order.push('close'); times.push(ctx.state.t); });
  ctx.events.on('doorsClosed', () => { order.push('closed'); });
  game.actions.startOrRetry();
  for(let i=0;i<1200;i++) game.update(.05);
  assert.deepEqual(order, ['warn','close','closed'], service);
  assert.ok(Math.abs((times[1]-times[0])-DOOR_WARNING_LEAD)<.06);
}
console.log('Door warning: once before door movement, all five services.');
