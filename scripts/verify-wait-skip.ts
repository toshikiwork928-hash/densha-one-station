/** 待避駅からの開始・途中到着を、全区間等速と空き時間だけ早送りで比較。 */
import assert from 'node:assert/strict';
import { attachSfx } from '../src/audio/sfx';
import { waitingTrafficSample } from '../src/audio/waiting-traffic';
import type { GameContext } from '../src/core/context';
import { fmtClock } from '../src/core/dom';
import { EventBus, type TimeOfDay } from '../src/core/events';
import { attachAutodrive } from '../src/debug/autodrive';
import { createGame } from '../src/game/loop';
import type { GameResult } from '../src/game/scoring';
import { createState } from '../src/game/state';
import { encounterMotion } from '../src/game/timed-waits';
import { createWaitSkip, WAIT_SPEED } from '../src/game/wait-skip';
import { ROUTES } from '../src/route';
import { scheduledConsist } from '../src/route/oncoming-stops';
import { WAKAYAMA_DEST } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { createTrainEnv } from '../src/sim/train';

// verify:oncoming と同じく、描画アダプター初期化に必要な canvas だけ用意する。
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({
  createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
}) }) } });
const { createCounterTraffic } = await import('../src/world/oncoming-timetable');

// 音声合成・予約の時計は通常フレームでのみ進める。追加刻みで発話をまとめて処理しない。
function speechClock(ctx: GameContext, hz: number) {
  const lines: [number, string][] = [];
  let now = 0, id = 0, busy = false, collisions = 0;
  const timers = new Map<number, { due: number; fn(): void }>();
  const schedule = (fn: () => void, delay = 0) => {
    // 30 Hz の端数を累積すると同じ2300 msがフレーム数によって1刻みずれる。予約を整数化する。
    timers.set(++id, { due: now + Math.ceil(delay * hz / 1000), fn });
    return id;
  };
  Object.assign(globalThis, {
    window: {
      addEventListener() {}, setTimeout: schedule, clearTimeout: (i: number) => timers.delete(i),
      speechSynthesis: {
        getVoices: () => [], get speaking() { return busy; },
        speak(line: { text: string; onend(): void }) {
          if (busy) collisions++;
          busy = true;
          lines.push([ctx.state.t, line.text]);
          schedule(() => { busy = false; line.onend(); }, 2300);
        },
        cancel() { if (busy) collisions++; busy = false; },
      },
    },
    SpeechSynthesisUtterance: class { constructor(public text: string) {} },
  });
  return { lines, advance() {
    now++;
    for (const [i, timer] of timers) if (timer.due <= now) {
      timers.delete(i); timer.fn();
    }
    assert.equal(collisions, 0, '発話の重複・途中打ち切り');
  } };
}

function prepare(id: string, time: TimeOfDay, stageId: string, hz = 20) {
  const service = id === 'kishiwada-namba' ? 'semiExpress' : 'local';
  const route = structuredClone(ROUTES[id]); route.timeOfDay = time;
  const state = createState(route, { stageId, service, mode: 'normal', vehicles: {} });
  const events = new EventBus();
  const ctx = { route, state, events, track: buildTrack(route), trainEnv: createTrainEnv(), assetsReady: true,
    envState: { timeOfDay: time, weather: 'clear', intensity: 0 }, cameraMode: 'cab' } as GameContext;
  const audio = speechClock(ctx, hz), game = createGame(ctx), sound = attachSfx(events, ctx);
  const wait = createWaitSkip(ctx, sound);
  return { ctx, game, wait, audio, sound };
}

function drive(id: string, time: TimeOfDay, stageId: string, hz: number, useSkip: boolean) {
  const { ctx, game, wait, audio, sound } = prepare(id, time, stageId, hz);
  const { state: st, events, actions, route } = ctx;
  const dt = 1 / hz;
  const traffic = createCounterTraffic(route, time, (code, k, up) => {
    const { id, ...spec } = scheduledConsist(code, k, up);
    return { ...spec, cars: spec.cars!, kind: spec.kind!, dest: up ? WAKAYAMA_DEST[id][0] : 'なんば' };
  }, st.sel.service);
  let motionFrames = 0, displayFrames = 0, peakNpc = 0;
  events.onTrafficFrame(() => {
    motionFrames++;
    traffic.update(route.startClock + st.t, st.train.s);
  });
  events.on('frame', () => displayFrames++);
  const transitions: unknown[] = [], samples: string[] = [], windows: string[] = [];
  const passSounds: number[][] = [];
  let score: GameResult | undefined, ticks = 0, additional = 0, inExtra = false;
  const clock = () => fmtClock(route.startClock + st.t);
  events.on('result', result => { score = result; });
  for (const key of ['doorOpen', 'doorWarning', 'doorClose', 'doorsClosed', 'platformAnnouncement',
    'depart', 'signalAspect', 'ats', 'arrive', 'banner'] as const) {
    events.on(key, event => {
      if (key !== 'signalAspect' && key !== 'banner') assert(!inExtra, clock() + ' ' + key);
      transitions.push([st.t, key, event]);
    });
  }
  attachAutodrive(ctx, () => {});
  const hook = (window as any).__qa.hook;
  assert(!wait.target);
  actions.startOrRetry();
  function step(extra: boolean) {
    inExtra = extra;
    game.update(dt);
    events.emit(extra ? 'waitStep' : 'frame', { dt, time: st.t, state: st.state });
    const sample = waitingTrafficSample(ctx);
    if (sample) passSounds.push([st.t, sample.gain, sample.speed, sample.pan, sample.doppler]);
    if (extra) {
      additional++;
      assert(!sample && !sound.announcementsBusy, clock() + ' 待避音・放送の保護');
      assert(st.state === 'dwell' && st.doors === 'open' && !st.train.v && st.train.notch <= 0);
      assert(st.dwellT > 15.9, clock() + ' 発車案内に入る前に復帰');
    }
    if (ticks++ % hz === 0) {
      const poses = st.timedWaits.map(w => encounterMotion(w, route.startClock + st.t));
      const npc = traffic.trains.filter(t => t.active).map(t => [t.id, t.head, t.v, t.stopped, t.station, t.delay, t.arrivedClock]);
      peakNpc = Math.max(peakNpc, npc.length);
      samples.push(JSON.stringify([st.t, st.state, st.target, st.train, st.signals, st.sigLimit, st.precedingS,
        st.precedingDoors, st.doors, st.dwellT, st.doorCloseT, st.flags, st.ats, st.penalties, st.overtake, poses, npc, sample]));
    }
    inExtra = false;
  }
  for (let frame = 0; !hook() && frame < hz * 2000; frame++) {
    if (st.state !== 'dwell' || st.doors !== 'open') assert(!wait.target);
    if (useSkip && !wait.active && wait.target) {
      windows.push(route.stations[st.target].name + '/' + wait.target + ' ' + clock());
      wait.toggle();
    }
    const before = ticks, wasActive = wait.active;
    wait.extraSteps(dt, () => step(true));
    step(false);
    if (wasActive && !wait.active) windows[windows.length - 1] += '→' + clock();
    assert(ticks - before <= (useSkip ? WAIT_SPEED : 1));
    audio.advance();
  }
  assert.equal(motionFrames, ticks);
  assert.equal(displayFrames, ticks - additional);
  assert(peakNpc > 0, id + ' 対向列車の比較対象');
  assert.equal(st.state, 'result');
  assert(score && score.last.index === st.endIndex && score.kind === 'stop');
  assert(!wait.target);
  actions.toggleReplay(); assert.equal(ctx.cameraMode, 'replay'); assert(!wait.target);
  actions.toggleReplay(); actions.startOrRetry(); assert(!wait.target);
  return { samples, transitions, score, passSounds, peakNpc, windows, lines: audio.lines, saved: additional / hz };
}

for (const [id, time, stage, hz] of [
  ['kishiwada-namba', 'morning', '2-8', 30], // 春木から泉大津の接続と高石の2本通過を経て羽衣まで
  ['kishiwada-namba', 'morning', '4-5', 20],
  ['kishiwada-namba', 'morning', '7-8', 20],
  ['namba-izumisano', 'noon', '14-15', 20], // 普通6841 高石
  ['namba-izumisano', 'morning', '8-9', 30], // 普通6821 堺、2本目の出現時に接近案内
  ['namba-izumisano', 'noon', '7-9', 20], // 七道から堺へ。戸閉め後に赤が残る場合を含む
  ['izumisano-namba', 'evening', '10-11', 20], // 普通6892 泉大津
  ['kishiwada-namba', 'morning', '2-3', 20], // 通常短停車
] as const) {
  const normal = drive(id, time, stage, hz, false), fast = drive(id, time, stage, hz, true);
  const name = [id, time, stage, hz].join(' ');
  assert.equal(fast.samples.length, normal.samples.length);
  normal.samples.forEach((sample, i) => assert.equal(fast.samples[i], sample, name + ' 経過' + i + '秒'));
  assert.deepEqual(fast.transitions, normal.transitions, name);
  assert.deepEqual(fast.score, normal.score, name);
  assert.deepEqual(fast.lines, normal.lines, name);
  assert.deepEqual(fast.passSounds, normal.passSounds, name);
  if (stage === '2-3' || stage === '7-9') assert.equal(fast.saved, 0);
  else assert(fast.saved > 0 && fast.passSounds.length > 0 && fast.lines.length > 0, name);
  if (stage === '14-15') assert(fast.saved > 195, '普通6841の高石で3分以上残る空き時間');
  if (stage === '8-9') assert(fast.windows[0]?.includes('/approach') && fast.windows[1]?.includes('/departure'));
  if (stage === '2-8') {
    assert(fast.windows.some(w => w.startsWith('泉大津/connection')));
    assert(fast.windows.some(w => w.startsWith('高石/approach')));
    assert(fast.windows.every(w => /^泉大津|^高石/.test(w)));
  }
  console.log(name, normal.samples.length, 'samples', fast.peakNpc, '対向最大', fast.score.total, '点', fast.lines.length, '発話',
    fast.saved.toFixed(1), '秒短縮', fast.windows.join(', '));
}

// 手動取消し、操作・中断後の再開、リセット。連続操作だけでは時刻を進めない。
{
  const { ctx, wait, game } = prepare('kishiwada-namba', 'morning', '7-8');
  const { actions, state } = ctx;
  actions.startOrRetry();
  for (let i = 0; i < 120; i++) game.update(.05);
  const t = state.t;
  assert.equal(wait.target, 'approach');
  wait.toggle();
  wait.extraSteps(0, () => assert.fail('停止時に進めない'));
  wait.toggle(); assert(!wait.active);
  actions.cycleCamera(); wait.toggle(); assert(wait.active);
  actions.setPaused(true, 'hidden'); assert(!wait.active && !wait.target);
  actions.setPaused(false); assert(!wait.active && wait.target);
  wait.toggle(); actions.setNotch(1); assert(!wait.active && !wait.target);
  actions.notchOff(); wait.toggle(); assert(wait.active);
  assert.equal(t, state.t);
  actions.setPaused(true); actions.quitToTitle(); assert(!wait.active && !wait.target);
  actions.startOrRetry(); assert(!wait.target);
}

// 泉大津。接近前の残りが10秒を切ってから一時停止した場合、次の接続中にも自動再開しない。
{
  const { ctx, game, wait, audio } = prepare('kishiwada-namba', 'morning', '4-5');
  const { actions, state: st, events } = ctx;
  const dt = .05, clock = () => ctx.route.startClock + st.t;
  function step(extra: boolean) {
    game.update(dt);
    events.emit(extra ? 'waitStep' : 'frame', { dt, time: st.t, state: st.state });
    if (!extra) audio.advance();
  }
  actions.startOrRetry();
  const start = clock();
  for (let i = 0; i < 99; i++) { assert(!wait.target); step(false); }
  for (let i = 0; i < 2; i++) step(false);
  assert.equal(wait.target, 'approach');
  wait.toggle();
  for (let i = 0; i < 120 && clock() < start + 52; i++) {
    wait.extraSteps(dt, () => step(true));
    step(false);
  }
  assert(wait.active && clock() >= start + 52 && clock() < start + 53);
  actions.setPaused(true); actions.setPaused(false);
  assert(!wait.active && !wait.target);
  for (let i = 0; i < 1100 && !wait.target; i++) {
    wait.extraSteps(dt, () => assert.fail('再開後に追加刻み'));
    step(false);
  }
  assert(!wait.active && wait.target === 'connection' && fmtClock(clock()) === '7:11:45');
}

// 昼の堺。後続の離脱音と自車の発車案内の間は約6秒だけ。力行しても開扉・戸閉め中や赤では発車しない。
{
  const { ctx, game, wait, audio } = prepare('namba-izumisano', 'noon', '8-9');
  const { actions, state: st, events } = ctx;
  actions.startOrRetry();
  const held = new Set<string>();
  for (let i = 0; i < 2700 && st.state === 'dwell'; i++) {
    assert(!wait.target);
    if (st.dwellT < 5) actions.setNotch(5);
    const blocked = st.train.notch > 0 && (st.doors !== 'closed' || st.signals[st.nextSignal] === 'R');
    if (blocked) held.add(st.doors);
    game.update(.05);
    events.emit('frame', { dt: .05, time: st.t, state: st.state });
    audio.advance();
    if (blocked && (st.doors !== 'closed' || st.signals[st.nextSignal] === 'R')) assert.equal(st.state, 'dwell');
  }
  assert.deepEqual([...held], ['open', 'closing', 'closed']);
  assert.equal(st.state, 'run');
}
