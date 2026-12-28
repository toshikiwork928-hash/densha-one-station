/** 実際の車体・駅・乗客・踏切を組み、同じ時刻の等速とスキップを照合。GPU・文字描画だけ代替する。 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { MAX_DT } from '../src/core/config';
import type { GameContext } from '../src/core/context';
import { EventBus, type TimeOfDay } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { createGame } from '../src/game/loop';
import { createState } from '../src/game/state';
import { encounterMotion } from '../src/game/timed-waits';
import { ROUTES } from '../src/route';
import { serviceOf } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import type { ServiceId } from '../src/route/types';
import { createTrainEnv } from '../src/sim/train';

type Scenario = [string, TimeOfDay, ServiceId, string, [string, number][]];
const cases: Record<string, Scenario> = {
  '0202': ['kishiwada-namba', 'morning', 'semiExpress', '7-8', [['0202', 46], ['3808', 33]]],
  '1702': ['kishiwada-namba', 'morning', 'semiExpress', '4-5', []],
  '6841': ['namba-izumisano', 'noon', 'local', '14-15', []],
  '6821': ['namba-izumisano', 'morning', 'local', '8-9', []],
  '2115': ['airport-namba', 'morning', 'airport', '17-21', []],
  '1908': ['izumisano-namba', 'night', 'express', '6-10', []],
};
const scenario = process.argv[2];
if (!scenario) {
  // 1路線ずつメッシュとテクスチャを解放する。
  for (const key of Object.keys(cases)) {
    const child = spawnSync(process.execPath, [process.argv[1], key], { stdio: 'inherit' });
    if (child.error) throw child.error;
    assert.equal(child.status, 0, key);
  }
  process.exit(0);
}
assert(cases[scenario], '未知の列車 ' + scenario);
const [id, time, service, stageId, watch] = cases[scenario];
const route = structuredClone(ROUTES[id]);
route.timeOfDay = time;
const state = createState(route, { stageId, service, mode: 'normal', vehicles: {} });
const events = new EventBus(), scene = new THREE.Scene(), track = buildTrack(route);
const camera = new THREE.PerspectiveCamera(65, 1, .1, 10000);
const pixels = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const canvas: any = new Proxy(function() {}, {
  get: (_, k) => k === Symbol.toPrimitive ? () => 0 :
    k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => pixels(w, h) :
    k === 'createImageData' ? pixels : k === 'measureText' ? () => ({ width: 100 }) : canvas,
  apply: () => canvas, set: () => true,
});
Object.assign(globalThis, {
  window: { innerWidth: 393, innerHeight: 852, devicePixelRatio: 1, addEventListener() {} },
  location: { search: '' }, matchMedia: () => ({ matches: false }),
  document: { createElement: () => ({ width: 0, height: 0, getContext: () => canvas }) },
});
THREE.PMREMGenerator.prototype.fromScene = () => new THREE.WebGLRenderTarget(1, 1);
THREE.PMREMGenerator.prototype.dispose = () => {};
const ctx = {
  scene, state, route, service: serviceOf(route, service), track, events, camera, cameraMode: 'cab',
  renderer: { shadowMap: { enabled: false }, compile() {}, capabilities: { getMaxAnisotropy: () => 4 }, getPixelRatio: () => 1 },
  assetsReady: true, light: { night: 0, tunnel: 0 },
  env: { fog: { far: 700 }, sun: new THREE.DirectionalLight(), hemi: new THREE.HemisphereLight() },
  envState: { timeOfDay: time, weather: 'clear', intensity: 0 }, rng: createRng(12345), trainEnv: createTrainEnv(),
} as unknown as GameContext;
const { buildStations } = await import('../src/world/stations');
const { buildCatenary } = await import('../src/world/catenary');
const { loadOsmFor, releaseOsmData } = await import('../src/world/osm-town');
const { createPlayerTrain } = await import('../src/world/player-train');
const { createRunPasses } = await import('../src/world/run-pass');
const { createOvertaking } = await import('../src/world/overtaking');
const { createOncoming } = await import('../src/world/oncoming');
const { createTrafficLivery } = await import('../src/world/traffic-livery');
const { buildCrossings } = await import('../src/world/crossings');
const { attachPilotMotion } = await import('../src/world/scenery-pilot-motion');
const { platformBoardingTrains, platformPassengers } = await import('../src/world/scenery-pilot-boarding');

await loadOsmFor(route);
buildStations(ctx);
buildCatenary(ctx);
releaseOsmData();
const livery = createTrafficLivery(ctx), counter = createOncoming(ctx, livery);
buildCrossings(ctx, counter, new Map());
const player = createPlayerTrain(ctx);
createOvertaking(ctx, livery);
createRunPasses(ctx, livery);
const game = createGame(ctx), a = ctx.actions;
attachPilotMotion(ctx).setEnabled(true);
const station = route.stations[state.fromIndex];
camera.position.copy(track.pathAt(station.stopS - 6, 0, 2));
camera.lookAt(track.pathAt(station.stopS, 0, 1));
camera.updateMatrixWorld();
const people = platformPassengers(ctx).filter(p => p.station === station.name);
const opposing = platformBoardingTrains(ctx, true);
const actors = scene.getObjectByName('pilot-street-life')!;
const gates = new Map<string, boolean>(), changes: unknown[] = [], calls: unknown[] = [];
events.on('crossing', e => {
  if (e.active === gates.get(e.id)) return;
  changes.push([state.t, e.id, e.active]); gates.set(e.id, e.active);
});
events.on('platformAnnouncement', e => calls.push([state.t, e]));

// 乗車する列車・扉への経路・歩いた距離と乗車完了を、描画対象外でも全刻み記録する。
let steps: string[] = [], moving = 0, hiddenMoving = 0, hidden = 0, hiddenOpposing = 0;
const board = new Set<string>();
events.onTrafficFrame(({ dt }, skipping) => {
  if (!dt) return;
  let walking = false, walkingToCounter = false;
  // 列番のない対向編成も含め、対象駅で全開した車両・車側と残り時間を照合する。
  const stops = opposing.filter(o => o.station === state.target);
  const sides = stops.map(({ train, left }) => {
    const faces = train.children.map(car => {
      const shell = car.getObjectByName('train-shell');
      assert(shell instanceof THREE.Mesh && Array.isArray(shell.material));
      const open = shell.material.slice(0, 2).map(m => !!m.userData.doorsOpen);
      assert.notEqual(open[0], open[1], '対向編成の両開きまたは両閉じ');
      return open[0] ? 0 : 1;
    });
    return [left, faces];
  });
  const journeys = people.map((p, i) => {
    const j = p.journey;
    if (!j) return p.gone ? 1 : 0;
    const distance = (state.t - j.start) * j.pace;
    if (distance > 0) walking = true;
    assert(j.slot.shell.material[j.slot.material].userData.doorsOpen, '全開でない扉への乗車');
    const other = stops.find(o => o.train === j.train);
    if (other && distance > 0) walkingToCounter = true;
    const train = j.train === player.group ? '自車' : other ? '対向' + other.train.children.length + '両'
      : j.train.userData.trainNo ?? j.train.name;
    board.add(i + '/' + train);
    return [train, j.start, j.pace, j.length, j.points.map(pt => pt.toArray()), distance];
  });
  if (walking) moving++;
  if (skipping) { hidden++; if (walking) hiddenMoving++; }
  if (skipping && walkingToCounter) hiddenOpposing++;
  const poses = state.timedWaits.map(w => encounterMotion(w, route.startClock + state.t));
  steps.push(JSON.stringify([state.t, state.train, state.doors, state.dwellT, state.signals, state.flags,
    state.precedingS, state.overtake, poses, counter.activeSpans(), sides, journeys]));
});

function sceneAtLanding() {
  const bodies: unknown[] = [], gates: unknown[] = [];
  for (const group of scene.children) {
    if (group.name.startsWith('crossing-')) {
      const parts: unknown[] = [];
      group.traverse(o => {
        if (o instanceof THREE.Group) parts.push([o.rotation.x, o.visible]);
        if (o instanceof THREE.Sprite) parts.push(o.visible);
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial) parts.push(o.material.color.getHex());
      });
      gates.push([group.name, parts]);
    }
    if ((!group.visible && group !== player.group) || !group.children[0]?.getObjectByName('train-shell')) continue;
    const cars = group.children.flatMap(car => {
      const shell = car.getObjectByName('train-shell');
      if (!(shell instanceof THREE.Mesh) || !Array.isArray(shell.material)) return [];
      return [[car.position.toArray(), car.quaternion.toArray(), shell.material.map(m => !!m.userData.doorsOpen)]];
    });
    if (cars.length) bodies.push([group.name, group.userData.trainNo, cars]);
  }
  assert(bodies.length > 0 && gates.length > 0);
  const actorsAtStation = actors.children.map(m => {
    assert(m instanceof THREE.InstancedMesh);
    return [m.name, m.count, Array.from(m.instanceMatrix.array.slice(0, 16 * m.count))];
  });
  return { t: state.t, bodies, gates, actorsAtStation };
}

function run(skip: boolean) {
  a.startOrRetry();
  steps = []; moving = hiddenMoving = hidden = hiddenOpposing = 0;
  changes.length = calls.length = 0;
  gates.clear(); board.clear();
  let elapsed = 0;
  function step(dt: number, internal = false) {
    elapsed += dt;
    if (!internal) game.update(dt);
    events.emit(internal ? 'waitStep' : 'frame', { dt, time: elapsed, state: state.state });
  }
  for (let i = 0; i < 8; i++) step(MAX_DT);
  const scenes = [sceneAtLanding()];
  const plan: [string, number][] = [...watch, ['departure', 21]];
  for (const [key, view] of plan) {
    a.setPaused(true);
    const choice = a.waitTargets().find(t => (t.kind === 'departure' ? t.kind : t.no) === key);
    assert(choice, key);
    if (skip) {
      assert(a.skipWait(choice));
      assert(!game.advanceWaitSkip(dt => step(dt, true), Infinity));
    } else {
      a.setPaused(false);
      while (state.t < choice.at) step(Math.min(MAX_DT, choice.at - state.t));
    }
    assert.equal(state.t, choice.at);
    step(0);
    scenes.push(sceneAtLanding());
    for (let i = 1; i <= Math.round(view / MAX_DT); i++) {
      step(MAX_DT);
      if (i % 100 === 0) scenes.push(sceneAtLanding());
    }
  }
  assert.equal(state.doors, 'closed');
  assert.equal(state.train.v, 0);
  const summary = { steps, scenes, calls: [...calls], changes: [...changes], moving, boarding: [...board],
    boarded: people.filter(p => p.gone).length, hidden, hiddenMoving, hiddenOpposing };
  a.quitToTitle();
  return summary;
}
const live = run(false), jump = run(true);
assert.equal(jump.steps.length, live.steps.length);
for (const [i, frame] of live.steps.entries()) assert.equal(jump.steps[i], frame, scenario + ' 刻み ' + i);
for (const key of ['calls', 'changes', 'scenes', 'moving', 'boarding', 'boarded'] as const) {
  assert.deepEqual(jump[key], live[key], scenario + ' ' + key);
}
assert(jump.hidden > 0);
if (scenario === '0202') {
  assert(jump.hiddenMoving > 0 && jump.boarded > 0, '2本待避の間の乗車を検査できていない');
  assert.equal(jump.calls.length, 2);
  assert(jump.boarding.every(name => name.endsWith('/自車')), '通過列車に乗車した');
}
if (scenario === '1702') {
  assert(jump.boarding.some(name => name.endsWith('/自車')));
  assert(jump.boarding.some(name => name.endsWith('/1702')), '接続列車の乗車を検査できていない');
  assert.equal(jump.boarded, jump.boarding.length);
}
if (scenario === '6841') {
  assert(jump.hiddenOpposing > 0, '高石で対向列車に乗る途中のスキップを検査できていない');
  assert.equal(jump.boarded, jump.boarding.length);
}
console.log(scenario, station.name, jump.steps.length, '刻み', jump.hidden, '内部更新', jump.scenes.length, '描画比較',
  jump.changes.length, '踏切変化', jump.calls.length, '放送', people.length, '待機', jump.moving, '歩行中',
  jump.hiddenMoving, 'うち内部', jump.hiddenOpposing, 'うち対向乗車中', jump.boarded, '乗車済', jump.boarding.join(','));
