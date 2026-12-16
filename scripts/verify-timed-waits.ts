// 途中始発でも、待避中の出発信号・通過側灯器・戸閉めを実際のゲーム進行で検査。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createState, departureTime, stagesOf } from '../src/game/state';
import { createGame } from '../src/game/loop';
import { createTrainEnv } from '../src/sim/train';
import { loopZone, selectableServices } from '../src/route/service';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { buildSignals } from '../src/world/signals';

const canvas: any = new Proxy(() => {}, { get: () => canvas, set: () => true, apply: () => canvas });
(globalThis as any).document ??= { createElement: () => ({ getContext: () => canvas }) };
let count = 0, overtakes = 0;
const semiExpress: string[] = [];
for (const source of Object.values(ROUTES)) for (const tod of ['morning','noon','evening','night'] as const) {
  const route = structuredClone(source);
  route.timeOfDay = tod;
  for (const { id: service } of selectableServices(route,tod)) {
    const stateFor = (stageId: string) => createState(route, { routeId: route.id, service, stageId, vehicles: {}, mode: 'normal' });
    const all = stateFor('all');
    if (all.timedWaits.length === 0) continue;
    const stages = stagesOf(route);
    for (const index of new Set(all.timedWaits.map(w => w.index))) {
      const expected = all.timedWaits.filter(w => w.index === index);
      const stop = route.stations[index];
      const tag = [route.id,tod,service,stop.name].join('/');
      const previous = stages.find(s => s.to === index);
      if (previous) assert.ok(!stateFor(previous.id).timedWaits.some(w => w.index === index),tag + ' 終了駅に待避は不要');
      const state = stateFor(stages.find(s => s.from === index)!.id);
      assert.deepEqual(state.timedWaits,expected,tag);
      const track = buildTrack(route), scene = new THREE.Scene();
      const ctx = { route, state, track, scene, trainEnv: createTrainEnv(), assetsReady: true, envState: {timeOfDay:tod},
        camera: new THREE.PerspectiveCamera(), cameraMode: 'cab', renderer: {shadowMap:{enabled:false}}, events: new EventBus() } as GameContext;
      const game = createGame(ctx);
      buildSignals(ctx);
      let banner = '';
      ctx.events.on('banner', e => banner = e.text);
      ctx.actions.startOrRetry();
      assert.equal(state.t,stop.scheduledArrival,tag);
      assert.equal(state.target,index,tag);
      assert.equal(state.doors,'open',tag);
      const zone = loopZone(stop)!;
      const signal = state.nextSignal, sg = route.signals![signal];
      assert.equal(signal,expected[0].signal,tag);
      assert.equal(state.signals[signal],'R',tag + ' 開始直後');
      const aspect = (lat: number) => {
        const base = track.at(sg.s,lat,0);
        const heads = scene.children.filter(o => o.position.distanceTo(base) < .001 && o.children.some(c => c.name === 'signal'));
        assert.equal(heads.length,1,tag + ' 出発信号機の位置 ' + lat);
        return heads[0].children.filter(o => o instanceof THREE.Sprite).findIndex(o => o.visible);
      };
      const main = Math.abs(zone.lat) < 6 ? zone.lat + Math.sign(zone.lat) * 1.3 - 2.7 : -2.5;
      const loop = zone.lat - 2.7;
      const depart = departureTime(route,index), clear = Math.max(...expected.map(w => w.clear));
      for (const w of expected) {
        assert.ok(banner.includes(w.text),tag);
        assert.ok(state.t < w.passing && w.passing < w.clear && w.clear < depart,tag);
        if (service === 'semiExpress') semiExpress.push(w.no);
      }
      const passed = new Set<string>();
      for (let tick=0; tick<12000 && String(state.doors) !== 'closed'; tick++) {
        game.update(.05);
        if (state.t < clear) assert.equal(state.signals[signal],'R',tag);
        for (const w of expected) if (state.t >= w.passing-1 && state.t < w.passing && !passed.has(w.no)) {
          ctx.events.emit('frame',{} as any);
          assert.equal(aspect(main),0,tag + ' 通過側');
          assert.equal(aspect(loop),2,tag + ' 待避側');
          passed.add(w.no);
        }
      }
      assert.equal(passed.size,expected.length,tag);
      assert.equal(state.doors,'closed',tag);
      assert.ok(state.t >= depart-.001 && state.t < depart+.15,tag);
      assert.notEqual(state.signals[signal],'R',tag + ' 発車時に開通しない');
      ctx.events.emit('frame',{} as any);
      assert.equal(aspect(main),2,tag + ' 通過後');
      assert.notEqual(aspect(loop),2,tag + ' 発車時');
      count++;
      overtakes += expected.length;
    }
  }
}
assert.deepEqual(semiExpress,['1702','0202','3808','2108']);
console.log({ waitingStarts: count, timedPassers: overtakes, semiExpress });
