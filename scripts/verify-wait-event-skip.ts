/** 待避駅での選択と、同じ刻み・運転操作の等速走行を比較する。 */
import assert from 'node:assert/strict';
import { localConnectionEncounter } from '../src/audio/connection-info';
import { attachSfx } from '../src/audio/sfx';
import { waitingCallEligible } from '../src/audio/waiting-platform';
import { waitingTrafficSample } from '../src/audio/waiting-traffic';
import { DOOR_CLOSE_TIME, MAX_DT, ORIGIN_DWELL } from '../src/core/config';
import type { GameContext } from '../src/core/context';
import { fmtClock } from '../src/core/dom';
import { EventBus, type TimeOfDay } from '../src/core/events';
import { attachAutodrive } from '../src/debug/autodrive';
import { createGame, type Game } from '../src/game/loop';
import type { GameResult } from '../src/game/scoring';
import { createState, departureTime, stagesOf } from '../src/game/state';
import { encounterMotion } from '../src/game/timed-waits';
import { waitsAt } from '../src/game/overtake';
import { attachGamepad } from '../src/input/gamepad';
import { LINES, ROUTES } from '../src/route';
import { courseMenu } from '../src/route/course-menu';
import { scheduledConsist } from '../src/route/oncoming-stops';
import { serviceOf, WAKAYAMA_DEST } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import type { ServiceId } from '../src/route/types';
import { createTrainEnv } from '../src/sim/train';

// verify:oncoming と同じ、描画モジュールの初期化用 canvas。
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({
  createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
}) }) } });
const { createCounterTraffic } = await import('../src/world/oncoming-timetable');

// 音声の時計は実時間側だけで進める。端末音声の再生中に選び直したときは取消も記録する。
function speechClock(ctx: GameContext) {
  const lines: [number, string][] = [];
  let now = 0, id = 0, playing = 0, collisions = 0, cancelled = 0;
  const timers = new Map<number, { at: number; fn(): void }>();
  const schedule = (fn: () => void, delay = 0) => {
    timers.set(++id, { at: now + delay, fn });
    return id;
  };
  Object.assign(globalThis, {
    window: {
      addEventListener() {}, setTimeout: schedule, clearTimeout: (i: number) => timers.delete(i),
      speechSynthesis: {
        getVoices: () => [], get speaking() { return playing !== 0; },
        speak(line: { text: string; onend(): void }) {
          if (playing || ctx.state.paused) collisions++;
          lines.push([ctx.state.t, line.text]);
          playing = schedule(() => { playing = 0; line.onend(); }, 2300);
        },
        cancel() { if (playing) { timers.delete(playing); playing = 0; cancelled++; } },
      },
    },
    SpeechSynthesisUtterance: class { constructor(public text: string) {} },
  });
  return { lines, get cancelled() { return cancelled; }, advance(dt: number) {
    now += dt * 1000;
    for (const [i, timer] of timers) if (timer.at <= now) {
      timers.delete(i); timer.fn();
    }
    assert.equal(collisions, 0, '停止中の発話・音声の重複');
  } };
}

type Trip = [string, TimeOfDay, ServiceId, string];
const haruki: Trip = ['kishiwada-namba', 'morning', 'semiExpress', '2-8'];
const izumi: Trip = ['kishiwada-namba', 'morning', 'semiExpress', '4-5'];
const high: Trip = ['kishiwada-namba', 'morning', 'semiExpress', '7-8'];
const local: Trip = ['namba-izumisano', 'noon', 'local', '14-15'];
const sakai: Trip = ['namba-izumisano', 'morning', 'local', '8-9'];

function prepare([id, time, service, stageId]: Trip) {
  const route = structuredClone(ROUTES[id]); route.timeOfDay = time;
  const state = createState(route, { stageId, service, mode: 'normal', vehicles: {} });
  const events = new EventBus();
  const ctx = { route, state, events, track: buildTrack(route), trainEnv: createTrainEnv(), assetsReady: true,
    envState: { timeOfDay: time, weather: 'clear', intensity: 0 }, cameraMode: 'cab' } as GameContext;
  const audio = speechClock(ctx), game = createGame(ctx);
  attachSfx(events, ctx);
  return { ctx, game, audio, actions: ctx.actions, state, events, route };
}

const standard = prepare(haruki);
standard.actions.startOrRetry();
const lead = departureTime(standard.route, standard.state.target) - standard.state.t;
assert.equal(lead, ORIGIN_DWELL + DOOR_CLOSE_TIME);
assert.equal(standard.state.dwellT, ORIGIN_DWELL);
console.log('通常開始', fmtClock(standard.route.startClock + standard.state.t), '発車まで', lead, '秒');

type Cue = [string, number]; // 選ぶ相手と、戻ってから等速で見る秒数
function run(trip: Trip, cues: Cue[], reference?: { steps: number[]; skipped: { to: number }[] }) {
  const { ctx, state: s, actions: a, events, route, game, audio } = prepare(trip);
  const traffic = createCounterTraffic(route, trip[1], (code, k, up) => {
    const { id, ...spec } = scheduledConsist(code, k, up);
    return { ...spec, cars: spec.cars!, kind: spec.kind!, dest: up ? WAKAYAMA_DEST[id][0] : 'なんば' };
  }, s.sel.service);
  const steps: number[] = [], samples: string[] = [], transitions: unknown[] = [];
  const visible: [number, string][] = [], skipped: { from: number; to: number }[] = [];
  const landings: string[] = [];
  let passSounds = 0;
  let result: GameResult | undefined, index = 0, next = Infinity, sampleAt = -Infinity;
  let motion = 0, frame = 0, extra = 0, peak = 0;
  events.on('result', r => { assert(!result); result = r; });
  events.on('doorOpen', ({ index }) => {
    // 通常のポーズは読み上げ中の1文を再開時に読み直す。比較する2走とも非対象駅では止めない。
    next = s.timedWaits.some(w => w.index === index) || waitsAt(route, ctx.service, index).length ? s.t + 3.5 : Infinity;
  });
  events.on('waitSkip', e => skipped.push(e));
  events.on('frame', ({ dt }) => { if (dt) frame++; });
  events.onTrafficFrame(({ dt }, skipping) => {
    if (!dt) return;
    motion++;
    traffic.update(route.startClock + s.t, s.train.s);
    if (skipping) {
      assert(dt > 0 && dt <= MAX_DT && s.paused && s.state === 'dwell' && s.doors === 'open');
      assert(s.train.v === 0 && s.train.notch <= 0 && s.dwellT > 14);
      assert(!waitingTrafficSample(ctx));
      extra++;
    }
    if (waitingTrafficSample(ctx)) passSounds++;
    steps.push(dt);
    if (s.t < sampleAt && !(reference?.skipped ?? skipped).some(g => g.to === s.t)) return;
    sampleAt = s.t + 1;
    const poses = s.timedWaits.map(w => encounterMotion(w, route.startClock + s.t));
    const npc = traffic.trains.filter(t => t.active).map(t => [t.id, t.head, t.v, t.stopped, t.station, t.delay, t.arrivedClock]);
    peak = Math.max(peak, npc.length);
    samples.push(JSON.stringify([s.t, s.state, s.target, s.train, s.signals, s.sigLimit, s.precedingS,
      s.precedingDoors, s.doors, s.dwellT, s.doorCloseT, s.flags, s.ats, s.penalties, s.overtake, poses, npc]));
  });
  for (const key of ['doorOpen', 'doorWarning', 'doorClose', 'doorsClosed', 'platformAnnouncement',
    'depart', 'signalAspect', 'ats', 'arrive', 'banner'] as const) events.on(key, e => {
      if (s.paused) assert(['signalAspect', 'banner', 'platformAnnouncement'].includes(key), key);
      transitions.push([s.t, key, e]);
    });
  events.on('platformAnnouncement', e => { if (!s.paused) visible.push([s.t, e.text]); });
  attachAutodrive(ctx, () => {});
  const hook = (window as any).__qa.hook;
  a.startOrRetry();
  const view = (dt: number) => {
    events.emit('frame', { dt, time: s.t, state: s.state });
    audio.advance(dt);
  };
  for (let i = 0; !hook() && i < 48000; i++) {
    if (!reference && index < cues.length && s.state === 'dwell' && s.doors === 'open' && s.t >= next) {
      a.setPaused(true);
      const list = a.waitTargets(), [wanted, see] = cues[index];
      const target = list.find(t => (t.kind === 'departure' ? t.kind : t.no ?? t.kind) === wanted);
      if (!target) {
        assert(!list.length, route.stations[s.target].name + ' で ' + wanted + ' が選べない ' + JSON.stringify(list));
        a.setPaused(false); next = Infinity;
      } else {
        const spoken = audio.lines.length, frames = frame;
        assert(a.skipWait(target) && !a.skipWait(target));
        assert(!game.advanceWaitSkip(dt => events.emit('waitStep', { dt, time: s.t, state: s.state }), Infinity));
        assert.equal(s.t, target.at);
        assert(!s.paused && frame === frames && audio.lines.length === spoken);
        if (target.kind === 'departure') assert(Math.abs(s.dwellT + DOOR_CLOSE_TIME - lead) < 1e-6);
        landings.push(route.stations[s.target].name + '/' + wanted + ' ' + fmtClock(route.startClock + s.t));
        next = see ? s.t + see : Infinity;
        index++;
        // main は着地したフレームでのみ、時刻を加算せず描画・音声を更新する。
        game.update(0); view(0);
      }
    }
    const dt = reference ? reference.steps[steps.length] : MAX_DT;
    assert(dt > 0 && dt <= MAX_DT);
    game.update(dt); view(dt);
  }
  assert.equal(motion, steps.length); assert.equal(motion, frame + extra);
  if (!reference) assert.equal(index, cues.length);
  assert(result && result.kind === 'stop' && result.last.index === s.endIndex);
  assert(peak > 0 && s.state === 'result' && audio.lines.length > 0);
  assert(!a.waitTargets().length);
  const done = s.t;
  a.toggleReplay(); assert.equal(ctx.cameraMode, 'replay');
  for (let i = 0; i < steps.length + 100 && ctx.cameraMode === 'replay'; i++) {
    game.update(MAX_DT);
    assert(skipped.every(g => s.t < g.from || s.t >= g.to), 'リプレイで省いた停車を再生');
  }
  assert.equal(ctx.cameraMode, 'cab'); assert.equal(s.t, done);
  a.startOrRetry(); assert.equal(s.state, 'dwell'); assert.equal(s.stops.length, 0); assert(!s.paused);
  a.quitToTitle(); assert.equal(s.state, 'title'); assert(!a.waitTargets().length);
  return { steps, samples, transitions, result, landings, lines: audio.lines, visible, extra, peak, passSounds, skipped, cancelled: audio.cancelled };
}

const depart: Cue = ['departure', 0];
const checks: [Trip, Cue[]][] = [
  [haruki, [['1702', 48], depart, ['0202', 35], ['3808', 33], depart]],
  [izumi, [depart]], [high, [['3808', 33], depart]], [high, [depart]],
  [local, [depart]], [sakai, [['2117', 16], ['0503', 36], depart]],
  [['namba-izumisano', 'noon', 'local', '13-15'], [depart]],
  [['namba-izumisano', 'noon', 'local', '7-9'], []],
  [['airport-namba', 'morning', 'airport', '17-21'], [['0707', 34], depart]],
  [['izumisano-namba', 'night', 'express', '6-10'], [depart]],
  [['kishiwada-namba', 'morning', 'semiExpress', '2-3'], []],
];
for (const [trip, cues] of checks) {
  const fast = run(trip, cues);
  const slow = run(trip, [], fast);
  const name = trip.join(' ');
  assert.equal(fast.samples.length, slow.samples.length);
  for (const [i, sample] of fast.samples.entries()) assert.equal(sample, slow.samples[i], name + ' sample ' + i);
  assert.deepEqual(fast.transitions, slow.transitions, name);
  assert.deepEqual(fast.result, slow.result, name);
  assert.equal(fast.extra > 0, cues.length > 0);
  const seen = ([t]: [number, string]) => !fast.skipped.some(g => t > g.from && t <= g.to);
  assert.deepEqual(fast.visible, slow.visible.filter(seen));
  assert.deepEqual(fast.lines.map(v => v[1]), slow.lines.filter(seen).map(v => v[1]), name + ' 端末音声');
  if (trip === haruki) {
    assert.equal(fast.lines.filter(([, line]) => line.includes('つうかします')).length, 2);
    assert.equal(fast.lines.filter(([, line]) => line.includes('ただいまとうちゃく')).length, 1);
  }
  if (trip === high) assert.equal(fast.lines.filter(([, line]) => line.includes('つうかします')).length, cues.length - 1);
  if (trip === izumi) assert(!fast.lines.some(([, line]) => line.includes('ただいまとうちゃく')));
  if (cues.some(([key]) => key !== 'departure')) assert(fast.passSounds > 0, name);
  console.log(name, fast.samples.length, '比較', fast.peak, '対向最大', fast.result.total, '点',
    fast.extra, '内部更新', fast.lines.length, '発話', fast.landings.join(', '));
}

// ポーズを閉じた後の古いボタン、同一ボタン連打、処理途中の操作、タブ非表示、中断と再挑戦。
{
  const { ctx, game, actions: a, state: s } = prepare(high);
  const pause = () => { a.setPaused(true); return a.waitTargets(); };
  a.startOrRetry();
  assert(!a.waitTargets().length && !game.advanceWaitSkip(() => assert.fail()));
  const start = s.t, notch = s.train.notch, original = pause();
  assert.deepEqual(original.map(t => t.kind === 'departure' ? t.kind : t.no), ['0202', '3808', 'departure']);
  game.update(.05); assert.equal(s.t, start);
  a.togglePause(); assert(!a.waitTargets().length && !a.skipWait(original[0]));
  a.setNotch(2); assert(!pause().length); a.setPaused(false);
  a.setNotch(notch);
  for (const property of [s.train, s.ats, s] as const) {
    const old = { ...property };
    if (property === s.train) s.train.v = .01;
    else if (property === s.ats) s.ats.state = 'warn';
    else s.doors = 'closing';
    assert(!pause().length); a.setPaused(false);
    Object.assign(property, old);
  }
  const target = pause()[1];
  assert(!a.skipWait(original[1]));
  assert(a.skipWait(target)); assert(!a.waitTargets().length && !a.skipWait(target));
  assert(game.advanceWaitSkip(() => {}, 0));
  const progress = s.t;
  a.notchStep(1); a.emergency(); a.atsAck(); a.startOrRetry(); a.cycleCamera(); a.togglePause();
  a.setPaused(false); game.update(.05);
  assert(s.paused && !a.canControl() && s.t === progress && ctx.cameraMode === 'cab' && s.train.notch === notch);
  a.setPaused(true, 'hidden');
  assert(!game.advanceWaitSkip(() => {}, Infinity)); assert(s.paused && s.t === target.at);
  assert.deepEqual(a.waitTargets().map(t => t.kind === 'departure' ? t.kind : t.scene), ['entry', 'departure']);
  assert(a.waitTargets().every(t => t.at > target.at));
  const next = a.waitTargets().at(-1)!;
  assert(a.skipWait(next)); assert(game.advanceWaitSkip(() => {}, 0)); a.quitToTitle();
  assert(!s.paused && s.state === 'title' && !a.waitTargets().length);
  assert(!game.advanceWaitSkip(() => assert.fail()));
  a.startOrRetry(); assert.equal(s.t, start);
  assert.equal(pause().length, 3); assert(!a.skipWait(next));
}

// 計算中に押し始めたゲームパッドの入力を、最初の表示フレームで新しい操作と誤認しない。
{
  const { ctx, actions: a, game, state: s, events } = prepare(high);
  const pad = { connected: true, buttons: Array.from({ length: 16 }, () => ({ pressed: false })), axes: [0, 0] };
  Object.assign(document, { querySelector: () => null });
  Object.assign(globalThis, { addEventListener() {} });
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  attachGamepad(ctx);
  const poll = () => events.emit('frame', { dt: MAX_DT, time: s.t, state: s.state });
  a.startOrRetry(); poll();
  const notch = s.train.notch;
  a.setPaused(true);
  assert(a.skipWait(a.waitTargets()[1]));
  assert(game.advanceWaitSkip(() => {}, 0));
  pad.buttons[9].pressed = pad.buttons[12].pressed = true; pad.axes[1] = -1;
  assert(!game.advanceWaitSkip(() => {}, Infinity));
  poll(); poll();
  assert(!s.paused && s.train.notch === notch, '処理中のStart・十字上・スティックが復帰時に発火した');
  pad.buttons[9].pressed = pad.buttons[12].pressed = false; pad.axes[1] = 0;
  poll(); pad.axes[1] = -1; poll();
  assert.equal(s.train.notch, notch + 1);
}

// 案内を聞いた相手は進入・到着直前に切り替える。過ぎた瞬間の再提示や、連続スキップはしない。
for (const [trip, seconds, scene] of [
  [izumi, 59, 'arrival'], [izumi, 70, 'arrival'], [high, 35, 'entry'], [high, 41, 'entry'],
  [local, 2, 'entry'], [local, 5, 'entry'],
] as const) {
  const { state: s, actions: a, game, audio, events } = prepare(trip);
  a.startOrRetry();
  const step = () => { game.update(MAX_DT); events.emit('frame', { dt: MAX_DT, time: s.t, state: s.state }); audio.advance(MAX_DT); };
  for (let i = 0; i < seconds / MAX_DT; i++) step();
  a.setPaused(true);
  const target = a.waitTargets()[0];
  assert(target.kind !== 'departure' && target.scene === scene);
  const at = s.t;
  a.setPaused(false); step(); assert(Math.abs(s.t - at - MAX_DT) < 1e-7);
  a.setPaused(true);
  assert(a.skipWait(a.waitTargets()[0])); game.advanceWaitSkip(() => {}, Infinity);
  const first = s.t;
  for (let i = 0; i < 240; i++) step();
  assert(Math.abs(s.t - first - 12) < 1e-7);
  a.setPaused(true);
  assert(!a.waitTargets().some(t => t.kind !== 'departure' && t.no === target.no));
  assert(a.waitTargets().every(t => t.at > s.t));
  if (trip === izumi) assert.equal(audio.lines.filter(([, line]) => line.includes('ただいまとうちゃく')).length, 1);
}

// 昼の堺では戸閉め完了後も停止現示が残る。力行しても三つの条件を越えない。
{
  const { state: s, actions: a, game } = prepare(['namba-izumisano', 'noon', 'local', '8-9']);
  a.startOrRetry(); a.setPaused(true);
  assert(a.skipWait(a.waitTargets().find(t => t.kind === 'departure')!));
  game.advanceWaitSkip(() => {}, Infinity);
  a.setNotch(5);
  const held = new Set<string>();
  for (let i = 0; i < 2400 && s.state === 'dwell'; i++) {
    if (s.doors !== 'closed' || s.signals[s.nextSignal] === 'R') held.add(s.doors);
    game.update(MAX_DT);
    if (s.doors !== 'closed' || s.signals[s.nextSignal] === 'R') assert.equal(s.state, 'dwell');
  }
  assert.deepEqual([...held], ['open', 'closing', 'closed']); assert.equal(s.state, 'run');
}
console.log('ポーズ・連打・ノッチ・中断・非表示・案内後の到着/進入・戸閉め/赤信号を確認');

// 前駅の戸閉め後に発車操作を遅らせ、実際に遅着する。遅延設定や時計を上書きしない。
for (const [trip, late, expected] of [
  [['namba-izumisano', 'noon', 'local', '7-9'], 145, ['2139', 'departure']],
  [['kishiwada-namba', 'morning', 'semiExpress', '6-8'], 105, ['3808', 'departure']],
  [['kishiwada-namba', 'morning', 'semiExpress', '3-5'], 340, []],
] as [Trip, number, string[]][]) {
  const { actions: a, game, state: s, ctx } = prepare(trip);
  attachAutodrive(ctx, () => {});
  a.startOrRetry();
  for (let i = 0; i < 18000 && (s.state === 'run' || s.target === s.fromIndex); i++) {
    if (s.doors === 'closed' && s.state === 'dwell') for (let n = 0; n < late / MAX_DT; n++) game.update(MAX_DT);
    (window as any).__qa.hook();
    game.update(MAX_DT);
  }
  assert(s.state === 'dwell' && s.target !== s.fromIndex);
  a.setPaused(true);
  const list = a.waitTargets();
  assert.deepEqual(list.map(t => t.kind === 'departure' ? t.kind : t.no), expected);
  if (list.length) {
    const choice = list.at(-1)!;
    assert(a.skipWait(choice));
    game.advanceWaitSkip(() => {}, Infinity);
    assert(!s.paused && s.t === choice.at && s.doors === 'open');
    for (let i = 0; i < 450 && s.doors !== 'closed'; i++) game.update(MAX_DT);
    assert(s.doors === 'closed' && Math.abs(s.t - choice.at - lead) < 3 * MAX_DT);
  }
}

// --all-starts では通常モードの列車ごとの行き先も一つずつ実行。案内中の相手と
// 実際のホーム進入を照合し、メニューにあるだけで見られない候補を検出する。
const visits = { announcement: 0, arrival: 0, entry: 0, connection: 0, pass: 0, withoutNumber: 0 };
function checkTrainTarget(ctx: GameContext, game: Game, i: number, tag: string) {
  const { state: s, route, events, actions: a } = ctx;
  const x = a.waitTargets()[i];
  assert(x && x.kind !== 'departure' && a.skipWait(x), tag);
  assert(!game.advanceWaitSkip(() => {}, Infinity));
  game.update(0);
  assert(!s.paused && s.t === x.at && s.doors === 'open' && s.train.v === 0, tag);
  let seen: number | undefined;
  const off = events.on('platformAnnouncement', e => {
    if (x.scene === 'entry' || !!e.arrived !== (x.scene === 'arrival') || e.station !== s.target) return;
    const o = s.overtake;
    const no = e.timedNo ?? (o && localConnectionEncounter(route, s.target, serviceOf(route, o.passedBy)!,
      o.seq, s.fromIndex, s.endIndex)?.no);
    assert.equal(x.no, no, tag);
    assert(waitingCallEligible(ctx, e), tag);
    seen = s.t;
  });
  const timed = s.timedWaits.find(w => w.index === s.target && w.no === x.no);
  const expected = x.scene === 'announcement' ? 2 : 5;
  while (seen == null && s.t - x.at < expected + MAX_DT) {
    game.update(MAX_DT);
    if (x.scene === 'entry' && (timed ? s.t >= timed.entry :
        s.overtake!.head >= route.stations[s.target].platform.from)) seen = s.t;
  }
  off();
  assert(seen != null && Math.abs(seen - x.at - expected) <= MAX_DT + 1e-6, tag);
  visits[x.scene]++; visits[x.kind]++;
  if (!x.no) visits.withoutNumber++;
}

// 運転画面が提供する全方向・時間帯・種別。通常は開始駅・長区間区分ごとに代表の終点を使い、
// --all-starts では全区間を3モードとも開始して、候補の有無と発車前の余裕を照合する。
const allStarts = process.argv.includes('--all-starts');
const modes = allStarts ? ['normal', 'recovery', 'timeOnly'] as const : ['normal', 'recovery'] as const;
let choices = 0, pairs = 0, fromDynamic = 0, fromTimed = 0, dynamic = 0, timed = 0;
for (const line of LINES) for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
  const menu = courseMenu(line, time);
  for (const { id: service } of menu.services) for (const { id } of menu.directions(service)) {
    const route = structuredClone(ROUTES[id]); route.timeOfDay = time;
    const all = createState(route, { service, stageId: 'all', mode: 'normal', vehicles: {} });
    const track = buildTrack(route), checked = new Set<string>();
    choices++;
    for (const stage of stagesOf(route)) {
      pairs++;
      const { from } = stage;
      const variable = waitsAt(route, serviceOf(route, service), from).length > 0;
      const waiting = variable || all.timedWaits.some(w => w.index === from);
      if (variable) fromDynamic++; else if (waiting) fromTimed++;
      const key = waiting ? from + '/' + !!(stage.long || stage.id === 'all') : 'ordinary';
      if (!allStarts && checked.has(key)) continue;
      checked.add(key);
      for (const mode of modes) {
        const state = createState(route, { service, stageId: stage.id, mode, vehicles: {} });
        const ctx = { route, state, track, events: new EventBus(), trainEnv: createTrainEnv(), assetsReady: true,
          envState: { timeOfDay: time }, cameraMode: 'cab' } as GameContext;
        const game = createGame(ctx), a = game.actions;
        a.startOrRetry(); a.setPaused(true);
        const list = a.waitTargets(), tag = [id, time, service, stage.id, mode].join('/');
        if (!waiting) { assert(!list.length, tag); continue; }
        if (variable) dynamic++; else timed++;
        assert(list.every((t, i) => t.at > state.t && (!i || t.at > list[i - 1].at)), tag);
        const target = list.at(-1);
        assert(target?.kind === 'departure' && a.skipWait(target), tag);
        assert(!game.advanceWaitSkip(() => {}, Infinity));
        assert(!state.paused && Math.abs(state.dwellT - ORIGIN_DWELL) < 1e-6 && state.t === target.at, tag);
        a.setPaused(true); assert(!a.waitTargets().length, tag); a.setPaused(false);
        for (let i = 0; i < 450 && state.doors !== 'closed'; i++) game.update(MAX_DT);
        assert(state.doors === 'closed' && Math.abs(state.t - target.at - lead) < 2 * MAX_DT + 1e-6, tag);
        if (allStarts && mode === 'normal') for (const [i, choice] of list.entries()) {
          if (choice.kind === 'departure') continue;
          a.quitToTitle(); a.startOrRetry(); a.setPaused(true);
          assert.deepEqual(a.waitTargets()[i], choice, tag);
          checkTrainTarget(ctx, game, i, tag);
        }
      }
    }
  }
}
assert(choices > 0 && pairs > 0 && fromDynamic > 0 && fromTimed > 0 && dynamic > 0 && timed > 0);
if (allStarts) {
  assert.equal(dynamic, fromDynamic * modes.length);
  assert.equal(timed, fromTimed * modes.length);
  assert(visits.connection > 0 && visits.pass > 0 && visits.arrival > 0 && visits.entry > 0);
  console.log('通常モードの列車ごとの行き先', visits);
  console.log('全区間・全モード', pairs * modes.length, '開始', dynamic + timed, '待避');
}
console.log({ choices, pairs, fromDynamic, fromTimed, dynamic, timed });
