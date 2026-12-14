// 実際の上下線のホーム、停車目標、先頭車の向きを使う。WebGL の代わりに扉材質の開閉フラグのみを与える。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { namba, nambaUp } from '../src/route/routes/namba';
import { shiokaze, shiokazeUp } from '../src/route/routes/shiokaze';
import { applyService } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildStations } from '../src/world/stations';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { placeCar } from '../src/world/emu';
import { pilotBoarding } from '../src/world/scenery-pilot-boarding';
import { pilotActors } from '../src/world/scenery-pilot-actors';
import { buildCommuterCar } from '../src/world/trains/commuter';

const sink: any = new Proxy(function () {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => sink }) };

for (const source of [shiokaze, shiokazeUp, namba, nambaUp]) {
  const route = structuredClone(source), track = buildTrack(route);
  const service = applyService(route, 'local')!;
  const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene(), events = new EventBus();
  const state = { state: 'dwell', doors: 'open', t: 0, dwellT: 16, target: 0, train: { v: 0 } };
  const ctx = { route, track, service, camera, scene, events, state, light: { night: 0, tunnel: 0 }, rng: createRng(), cameraMode: 'outside' } as GameContext;
  await loadOsmFor(route);
  buildStations(ctx); releaseOsmData();
  const train = new THREE.Group(), car = new THREE.Group();
  train.name = 'playerTrain'; scene.add(train); train.add(car);
  const open = new THREE.MeshStandardMaterial(), closed = new THREE.MeshStandardMaterial();
  open.userData.doorsOpen = true;
  const shell = new THREE.Mesh(buildCommuterCar('new', 'head', 19.5, false, []).shell, [closed, closed]);
  shell.name = 'train-shell'; car.add(shell);
  const actors = pilotActors(), draw = pilotBoarding(ctx);
  const frame = (t: number) => {
    state.t = t;
    actors.begin(0); const n = draw(actors, t); actors.end();
    for (const mesh of actors.group.children as THREE.InstancedMesh[]) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count);
      assert.ok(mesh.instanceMatrix.array.slice(0, mesh.count * 16).every(Number.isFinite));
    }
    return n;
  };
  const served: string[] = [], skipped: string[] = [];
  for (let i = 0; i < route.stations.length - 1; i++) {
    const station = route.stations[i], mid = station.stopS - 10;
    camera.position.copy(track.pathAt(mid, 7, 2));
    placeCar(car, track.pathAt(mid + 7.15, 0, .38), track.pathAt(mid - 7.15, 0, .38));
    state.target = i; state.t = 0;
    events.emit('doorOpen', { index: i, station });
    const right = station.platform.side === 'R';
    shell.material = right ? [closed, open] : [open, closed];
    assert.equal(frame(.1), 0, 'wrong side');
    shell.material = right ? [open, closed] : [closed, open];
    state.train.v = .01; assert.equal(frame(.15), 0, 'moving'); state.train.v = 0;
    ctx.cameraMode = 'cab'; assert.equal(frame(.2), 0, 'hidden train'); ctx.cameraMode = 'outside';
    const queued = frame(.22);
    if (!queued) { skipped.push(station.name); continue; }
    served.push(station.name);
    assert.equal(frame(2), queued * 2, 'alight before boarding');
    assert.equal(frame(2), queued * 2, 'pause');
    assert.equal(frame(6.7), queued, 'only people clear of train remain');
    state.doors = 'closing'; shell.material = [closed, closed];
    assert.equal(frame(7), queued);
    events.emit('reset'); assert.equal(frame(8), 0);
    state.doors = 'open';
  }
  console.log(route.id, { served, skipped });
  assert.ok(served.length >= 4, 'at least four normal platforms have clear space');
}
