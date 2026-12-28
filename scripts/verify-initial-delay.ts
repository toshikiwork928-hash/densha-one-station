// 遅延回復を通常の選択・運転処理に通す。ブラウザー描画とは別に、実時計と信号の境界を検査。
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { DOOR_CLOSE_TIME, ORIGIN_DWELL } from '../src/core/config';
import { displayedClockDifference, fmtClock, fmtClockTenths } from '../src/core/dom';
import { LINES, ROUTES } from '../src/route';
import { dispatchMenu } from '../src/route/dispatch';
import { realDayOf, realTrainFor } from '../src/route/real-diagram';
import { scheduledConsist } from '../src/route/oncoming-stops';
import { serviceOf, WAKAYAMA_DEST } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import type { ServiceId, TimeOfDay } from '../src/route/types';
import { createTrainEnv } from '../src/sim/train';
import { createState, departureTime, stagesOf, type GameMode } from '../src/game/state';
import { loadSelection, selectionForLine } from '../src/game/selection';
import { RECOVERY_DELAYS, delayText, departureConflict, recoveryTarget, regainedSeconds } from '../src/game/recovery';
import { judgeStop, scoreGame } from '../src/game/scoring';
import { createGame } from '../src/game/loop';
import { timetablePace } from '../src/game/timetable-pace';
import { encounterMotion, scheduledOvertakes } from '../src/game/scheduled-overtakes';
import { waitsAt, overtakeZone } from '../src/game/overtake';
import { waitingTrafficSample } from '../src/audio/waiting-traffic';
import { departureMessages } from '../src/audio/announce-text';
import { attachAutodrive } from '../src/debug/autodrive';
import './verify-1717-local-scenes';

const memory = new Map<string, string>();
Object.assign(globalThis, {
  window: {}, localStorage: { getItem: (k: string) => memory.get(k), setItem: (k: string, v: string) => memory.set(k, v) },
  document: { createElement: () => ({ getContext: () => ({
    createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
  }) }) },
});
const { createCounterTraffic, counterTimetable } = await import('../src/world/oncoming-timetable');

function setup(id: string, time: TimeOfDay, service: ServiceId, from: string, to: string,
               mode: GameMode, recoveryDelay?: number) {
  const route = structuredClone(ROUTES[id]);
  route.timeOfDay = time;
  const index = (name: string) => route.stations.findIndex(s => s.name === name);
  const stageId = index(from) + '-' + index(to);
  const state = createState(route, { service, stageId, mode, recoveryDelay, vehicles: {}, routeId: id });
  assert.deepEqual([state.sel.service, state.fromIndex, state.endIndex], [service, index(from), index(to)]);
  return simulator(route, state, time);
}

function simulator(route: typeof ROUTES[string], state: ReturnType<typeof createState>, time: TimeOfDay) {
  const ctx = { route, state, events: new EventBus(), track: buildTrack(route), trainEnv: createTrainEnv(),
    assetsReady: true, envState: { timeOfDay: time, weather: 'clear', intensity: 0 }, cameraMode: 'cab' } as GameContext;
  const game = createGame(ctx);
  const calls: string[] = [], banners: string[] = [];
  ctx.events.on('platformAnnouncement', e => calls.push(e.text));
  ctx.events.on('banner', e => banners.push(e.text));
  return { ctx, game, state, route, calls, banners, clock: () => route.startClock + state.t };
}
const express = (mode: GameMode, sec?: number, to = '岸和田') =>
  setup('namba-izumisano', 'evening', 'express', '泉大津', to, mode, sec);
const passers = (code: string, ordinal: number, up: boolean) => {
  const { id, ...spec } = scheduledConsist(code, ordinal, up);
  return { ...spec, dest: up ? WAKAYAMA_DEST[id][0] : 'なんば' };
};

assert.deepEqual(RECOVERY_DELAYS, [60,120,180,240,300,360,420,480,540,600]);
assert.equal(fmtClockTenths(67019.94), '18:36:59.9');
assert.equal(fmtClockTenths(67019.97), '18:37:00.0');
// 岸和田18:27:12着。0.05秒、分の繰り上がり、早着時も表示した時刻と同じ差を出す。
assert.equal(fmtClockTenths(64920 + 1573.05), '18:28:13.1');
assert.equal(displayedClockDifference(64920 + 1573.05, 66432), 61.1);
assert.equal(displayedClockDifference(67019.97, 66432), 588);
assert.equal(displayedClockDifference(66431.94, 66432), -.1);
assert.equal(displayedClockDifference(66431.97, 66432), 0);
assert.deepEqual([0,20,45,60,580.9,600,661].map(delayText), ['0秒','20秒','45秒','1分','9分40秒','10分','11分1秒']);
{
  const {state: st, ctx, route} = express('recovery');
  const a = ctx.actions;
  assert.equal(st.lateStart, 20);
  const standard = st.t;
  for (const delay of RECOVERY_DELAYS) {
    a.selectRecoveryDelay(delay);
    assert.equal(st.t, standard - 20 + delay);
    assert.equal(st.lateStart, delay);
  }
  a.selectStage(1);
  assert.equal(st.lateStart, 600);
  a.selectStage(-1);
  a.selectMode(1);
  assert.equal(st.sel.mode, 'timeOnly');
  assert.equal(st.lateStart, 0);
  a.selectRecoveryDelay(120);
  a.selectMode(1);
  assert.equal(st.sel.mode, 'normal');
  assert.equal(st.lateStart, 0);
  a.selectMode(1);
  assert.equal(st.lateStart, 600);
  assert.deepEqual(selectionForLine('shiokaze'), loadSelection());
  const saved = loadSelection()!;
  assert.equal(createState(structuredClone(route), saved).lateStart, 600);
  a.startOrRetry();
  a.selectRecoveryDelay(60);
  assert.equal(st.lateStart, 600);
  a.quitToTitle();
  a.selectRecoveryDelay();
  assert.equal(st.lateStart, 20);
  assert.equal(loadSelection()?.recoveryDelay, undefined);
  for (const invalid of [0, -60, 600.5, 601, Infinity, NaN, '600', null]) {
    const v = createState(route, { ...saved, recoveryDelay: invalid as number });
    assert.equal(v.lateStart, 20);
    assert.equal(v.sel.recoveryDelay, undefined);
  }
  assert.equal(express('recovery', undefined, '泉佐野').state.lateStart, 45);
}

// 同じ急行を途中駅から。対向として収録された便と、同一方向で実際に扱う相手を区別。
const opposite = counterTimetable('izumisano-namba', 'evening')!;
const station = ROUTES['izumisano-namba'].stations.findIndex(s => s.name === '泉大津');
for (const [id, time, dest] of [['1717','18:22:00','和歌山市'], ['6705','18:23:00','みさき公園'],
  ['2199','18:32:00','関西空港'], ['7005','18:33:00','関西空港']]) {
  const point = opposite.find(t => t.id === id && t.dest === dest)?.points.find(p => p.station === station);
  assert(point && fmtClock(point.depart) === time);
}
// 下り1717を運転するときは、なんば行きの上り列車を対向に使う。
const north = ROUTES['namba-izumisano'];
const inbound = counterTimetable(north.id, 'evening')!;
for (const [id, name, time] of [['6524','泉大津','18:32:00'], ['2198','岸和田','18:37:00']]) {
  const index = north.stations.findIndex(s => s.name === name);
  const point = inbound.find(t => t.id === id && t.dest === 'なんば')?.points.find(p => p.station === index);
  assert(point?.stop && fmtClock(point.depart) === time);
}
const snapshots = [];
for (const [mode, setting, delay] of [
  ['normal', 600, 0], ['recovery', undefined, 20], ['timeOnly', 600, 0],
  ['recovery', undefined, 45], ['recovery', 60, 60], ['recovery', 600, 600],
] as const) {
  const { ctx, game, route, state: st, clock, calls, banners } = express(mode, setting, delay === 45 ? '泉佐野' : '岸和田');
  const train = realTrainFor(route, st.sel.service, st.fromIndex, st.endIndex)!;
  assert.equal(train.no, '1717');
  assert.equal(fmtClock(train.start), '18:02:00');
  assert(!realDayOf(route)?.trains.some(t => t.no === '2199' || t.no === '7005'));
  assert.equal(ctx.service?.destination, '和歌山市');
  assert.equal(fmtClock(route.startClock + route.stations.find(s => s.name === '岸和田')!.scheduledArrival), '18:27:12');
  assert.equal(fmtClock(clock() - delay), '18:22:40');
  assert.equal(route.stations[st.fromIndex].mainTrack, '2番線');
  assert.equal(route.stations[st.fromIndex].loopTrack, '1番線');
  const plans = scheduledOvertakes(route, train, ctx.service!, st.fromIndex, st.endIndex);
  assert.deepEqual(plans.filter(p => p.index === st.fromIndex).map(p => p.encounter.no), ['6705']);
  const local = plans[0];
  assert.equal(fmtClock(local.encounter.arrival), '18:18:25');
  assert.equal(fmtClock(local.encounter.departure), '18:23:20');
  assert.equal(local.encounter.dest, 'みさき公園');
  const lines = departureMessages(route, st.fromIndex, false, ctx.service, true, st.endIndex);
  assert.match(lines[1].text, /Wakayama-shi.*Kishiwada/);
  const estimate = departureConflict(st, st.fromIndex, st.t)?.clear ?? st.t;
  ctx.actions.startOrRetry();
  const open = clock(), signal = st.nextSignal, stop = st.train.s;
  assert.equal(open, 66160 + delay - ORIGIN_DWELL - DOOR_CLOSE_TIME);
  assert.equal(st.overtake, null);
  assert.equal(st.timedWaits.length, 0);
  assert.equal(waitingTrafficSample(ctx), undefined);
  const conflict = delay === 45 || delay === 60;
  if (conflict) assert.equal(fmtClock(route.startClock + estimate),'18:23:53');
  if (delay === 60) assert(Math.abs(st.originSignalWait - 13.54) < .01);
  else assert.equal(st.originSignalWait, 0);
  assert.equal(st.signals[signal], conflict ? 'R' : 'G');
  assert.equal(encounterMotion(local, open)?.doors, delay < 60);
  if (delay === 600) assert(encounterMotion(local, open)!.head - local.stop > 1100);
  ctx.actions.togglePause();
  game.update(.05);
  assert.equal(clock(), open);
  ctx.actions.togglePause();
  ctx.actions.setNotch(1);
  const zone = overtakeZone(route, st.fromIndex)!;
  let held = 0;
  for (let k = 0; k < 1000 && st.state === 'dwell'; k++) {
    const tail = encounterMotion(local, clock())!.head - local.length;
    if (conflict && tail <= zone.outTo + 5) {
      assert.equal(st.signals[signal], 'R');
      if (st.doors === 'closed') held++;
    }
    assert.equal(st.train.s, stop);
    game.update(.05);
  }
  assert.equal(st.state, 'run');
  assert.equal(st.doors, 'closed');
  assert.equal(st.signals[signal], 'G');
  assert.equal(held > 0, conflict);
  assert(Math.abs(st.t - estimate) < .16);
  if (!conflict) assert(Math.abs(clock() - 66160 - delay) < .16);
  else assert(encounterMotion(local, clock())!.head - local.length > zone.outTo + 5);
  if (delay === 600) assert.equal(timetablePace(ctx), null);
  assert.equal(calls.length, 0);
  assert(!banners.some(b => /待ち合わせ|通過待ち/.test(b)));
  const traffic = createCounterTraffic(route, 'evening', passers, 'express');
  traffic.update(clock(), st.train.s);
  const active = traffic.trains.filter(t => t.active).map(t => t.id);
  assert(active.length > 0 && !active.includes('6705'));
  if (delay === 600) {
    assert(active.includes('6524') && active.includes('2198'));
    assert(!active.includes('2199') && !active.includes('7005'));
  }
  snapshots.push({ mode, delay, open: fmtClock(open), leave: fmtClock(clock()), held: held * .05, active });
}
assert.notDeepEqual(snapshots[0].active, snapshots.at(-1)!.active);
assert.deepEqual(snapshots[0].active, snapshots[2].active);
console.table(snapshots.map(v => ({...v, active:v.active.join(',')})));

// 回復量は発車目安での遅れとの差、定刻差は元の時刻との差。安全違反、早着、失格を別々に確認。
{
  // 信号が進行に変わった後、さらに任意で待っても回復の基準を動かさない。
  const { ctx, state: st, game } = express('recovery', 60);
  const hold = st.originSignalWait;
  ctx.actions.startOrRetry();
  for (let i = 0; i < 1200; i++) game.update(.05);
  assert.equal(st.state, 'dwell');
  assert.equal(st.signals[st.nextSignal], 'G');
  ctx.actions.setNotch(1);
  game.update(.05);
  assert.equal(st.state, 'run');
  assert.equal(st.originSignalWait, hold);
  assert(regainedSeconds(st.lateStart, 80, hold) < 0);
}
{
  const {route, state: st} = express('recovery', 600);
  const k = st.endIndex, sta = route.stations[k];
  st.train.s = sta.stopS;
  const points = (delay: number) => {
    st.t = sta.scheduledArrival + delay;
    const j = judgeStop(route, st, k, 'stop');
    assert.equal(j.delay, delay);
    return j.timePts;
  };
  assert.deepEqual([610,602.5,600,590,580,0,-5,-10].map(points), [0,15,20,30,40,40,40,36]);
  assert.equal(regainedSeconds(600,-10),600);
  assert.equal(regainedSeconds(600,610),-10);
  assert.deepEqual([1,2,3,4].map(n => recoveryTarget(60,n)), [20,40,60,60]);
  st.notchAtStop = -5;
  assert.equal(points(580),20);
  st.notchAtStop = -4;
  st.stops.push(judgeStop(route,st,k,'stop'));
  assert.equal(points(580),30);
  assert.equal(points(560),40);
  st.overspeed = 1;
  assert.equal(points(580),20);
  st.stops.push(judgeStop(route,st,k,'stop'));
  assert.equal(scoreGame(st).safePts,18);
  st.stops.push(judgeStop(route,st,k,'overrun'));
  assert.equal(scoreGame(st).total,0);
  for (const [mode, delay, stop, time] of [
    ['normal',1,50,30], ['recovery',20,40,0], ['recovery',-5,40,40], ['timeOnly',1,0,78],
  ] as const) {
    const item = express(mode);
    item.state.train.s = item.route.stations[k].stopS;
    item.state.t = item.route.stations[k].scheduledArrival + delay;
    const j = judgeStop(item.route,item.state,k,'stop');
    assert.deepEqual([j.stopPts,j.timePts], [stop,time]);
  }
}

// 待避そのものを消さない。定刻発では実際の信号・音・放送、10分遅発では終了済みの接続なし。
for (const [id, time, service, from, to, dynamic] of [
  ['namba-izumisano','noon','local','堺','湊',true],
  ['kishiwada-namba','morning','semiExpress','泉大津','松ノ浜',false],
] as const) for (const delay of [0,600]) {
  const { game, state: st, ctx, calls, banners } = setup(id, time, service, from, to, delay ? 'recovery' : 'normal', delay);
  ctx.actions.startOrRetry();
  const signal = st.nextSignal;
  assert.equal(st.signals[signal], delay ? 'G' : 'R');
  assert.equal(!!st.overtake, !delay && dynamic);
  const wait = st.timedWaits.find(w => w.index === st.fromIndex);
  assert.equal(!!wait, !delay && !dynamic);
  let audible = false, stopped = false;
  ctx.actions.setNotch(1);
  for (let k = 0; k < 12000 && st.state === 'dwell'; k++) {
    if ((wait && st.t < wait.clear) || (st.overtake && !st.overtake.cleared)) assert.equal(st.signals[signal], 'R');
    if (st.overtake?.stage === 'stopped') {
      stopped = true;
      assert.equal(waitingTrafficSample(ctx), undefined);
    }
    if (!audible && waitingTrafficSample(ctx)) {
      audible = true;
      ctx.actions.togglePause();
      assert.equal(waitingTrafficSample(ctx), undefined);
      ctx.actions.togglePause();
      assert(waitingTrafficSample(ctx));
    }
    game.update(.05);
  }
  assert.equal(st.state, 'run');
  assert.equal(st.signals[signal], 'G');
  assert.equal(audible, !delay);
  assert.equal(stopped, !delay && dynamic);
  assert.equal(calls.length, delay ? 0 : 2);
  assert.equal(banners.some(b => /待ち合わせ|通過待ち/.test(b)), !delay);
  assert.equal(waitingTrafficSample(ctx), undefined);
  console.log('接続', from, delay, '放送', calls.length, '音', audible);
}

// 堺で2本の後続列車のどちらまでが通過済みか。到着の1フレーム前に位置と時刻を置く境界検査。
for (const phase of ['接近前','接続中','1本通過後','2本通過後'] as const) {
  const { game, ctx, state: st, route, calls } = setup('namba-izumisano','morning','local','七道','湊','recovery',600);
  const index = route.stations.findIndex(s => s.name === '堺');
  const waits = st.recoveryTraffic!.waits.filter(w => w.index === index);
  assert.deepEqual(waits.map(w => w.no), ['2117','0503']);
  const [first, last] = waits;
  const arrival = { 接近前:first.entry - 40, 接続中:first.encounter.arrival - route.startClock + 1,
    '1本通過後':first.clear + 1, '2本通過後':last.clear + 1 }[phase];
  ctx.actions.startOrRetry();
  st.state = 'run';
  st.doors = 'closed';
  st.target = index;
  st.train.s = route.stations[index].stopS;
  st.nextSignal = first.signal;
  st.stopTimer = 3;
  st.t = arrival - .05;
  game.update(.05);
  assert.equal(st.state,'dwell');
  assert.equal(!!st.overtake, phase === '接近前');
  assert.deepEqual(st.timedWaits.map(w => w.no), phase === '接続中' ? ['2117','0503'] : phase === '1本通過後' ? ['0503'] : []);
  assert.equal(st.signals[first.signal],phase === '2本通過後' ? 'G' : 'R');
  let audible = false;
  ctx.actions.setNotch(1);
  for (let k = 0; k < 14000 && st.state === 'dwell'; k++) {
    if ((st.overtake && !st.overtake.cleared) || st.timedWaits.some(w => st.t < w.clear)) {
      assert.equal(st.signals[first.signal], 'R',phase);
    }
    if (waitingTrafficSample(ctx)) audible = true;
    game.update(.05);
  }
  assert.equal(st.state,'run');
  assert.equal(st.signals[first.signal],'G');
  assert.equal(audible, phase !== '2本通過後');
  assert.equal(calls.length, {接近前:4, 接続中:3, '1本通過後':2, '2本通過後':0}[phase], phase);
  assert.equal(calls.some(text => text.includes('空港急行')), phase === '接続中' || phase === '接近前');
}

// 動的な相手を出すタイミングで既に相手が駅にいれば、停車確定前の描画から実時計を使う。
{
  const { game, ctx, state: st, route, calls } = setup('namba-izumisano','noon','local','七道','湊','recovery',60);
  const index = route.stations.findIndex(s => s.name === '堺');
  const wait = st.recoveryTraffic!.waits.find(w => w.index === index)!;
  ctx.actions.startOrRetry();
  st.state = 'run';
  st.target = index;
  st.doors = 'closed';
  st.train.s = route.stations[index].stopS - 10;
  st.nextSignal = wait.signal;
  st.t = wait.encounter.arrival - route.startClock + 1;
  game.update(.05);
  game.update(.05);
  assert.equal(st.state,'run');
  assert.deepEqual(st.timedWaits.map(w => w.no), [wait.no]);
  assert.equal(st.overtake,null);
  assert.equal(calls.length,0);
  assert.equal(waitingTrafficSample(ctx),undefined);
  st.t = wait.clear + 1;
  st.train.s = route.stations[index].stopS;
  st.stopTimer = 3;
  game.update(.05);
  assert.equal(st.state,'dwell');
  assert.equal(st.timedWaits.length,0);
  assert.equal(st.signals[wait.signal],'G');
  assert.equal(calls.length,0);
}

// 運転と採点の通し検査。開発用の制限・信号追従操作で走行し、時刻や停車位置は上書きしない。
function drive(sim: ReturnType<typeof simulator>, maxSeconds: number) {
  const { ctx, state: st, game, clock, route } = sim;
  attachAutodrive(ctx, () => {});
  const { hook } = (window as any).__qa;
  ctx.actions.startOrRetry();
  const initial = clock();
  for (let k = 0; k < maxSeconds * 30 && !hook(); k++) game.update(1 / 30);
  assert.equal(st.state, 'result', route.id + ' ' + route.stations[st.target]?.name);
  const r = scoreGame(st);
  assert.equal(r.kind, 'stop');
  assert.equal(r.penalties.redPass, 0);
  assert.equal(r.penalties.atsBrake, 0);
  assert.equal(r.last.index, st.endIndex);
  assert.equal(r.last.delay, st.t - route.stations[st.endIndex].scheduledArrival);
  assert.equal(r.recoveryStart, st.sel.mode === 'recovery' ? st.sel.recoveryDelay : undefined);
  assert.equal(r.total, Math.round(r.stopPts + r.timePts + r.safePts));
  console.log('通し', route.id, st.sel.service, st.sel.stageId, st.lateStart, fmtClockTenths(clock()),
    '遅れ', +r.last.delay.toFixed(1), '短縮', st.lateStart ? +regainedSeconds(st.lateStart,r.last.delay,r.originSignalWait).toFixed(1) : '対象外',
    '停車', r.stops.length, '通過', r.passes.length, '得点', [r.stopPts,r.timePts,r.safePts].map(n => +n.toFixed(1)));
  ctx.actions.toggleReplay();
  assert.equal(ctx.cameraMode, 'replay');
  for (let i = 0; i < 20; i++) game.update(.05);
  ctx.actions.toggleReplay();
  assert.equal(ctx.cameraMode, 'cab');
  assert.equal(st.state, 'result');
  ctx.actions.startOrRetry();
  assert.equal(clock(), initial);
  ctx.actions.quitToTitle();
  assert.equal(st.state, 'title');
  return r;
}
for (const [mode, seconds] of [['normal',undefined], ['recovery',undefined], ['recovery',60], ['recovery',600]] as const) {
  const r = drive(express(mode, seconds), 500);
  assert.equal(r.passes.length,3);
  assert.equal(r.safePts,20);
  if (seconds === 60) {
    assert(r.originSignalWait && r.last.delay > seconds && r.last.delay < seconds + r.originSignalWait);
    assert(r.timePts > 30 && r.timePts < 33);
  } else assert.equal(r.originSignalWait, undefined);
  if (seconds === 600) assert(r.last.delay > 0);
}
for (const [time, service, count] of [['evening','express',8], ['morning','local',27]] as const) {
  const r = drive(setup('namba-izumisano',time,service,'なんば','泉佐野','recovery',600), 6000);
  assert.equal(r.stops.length,count);
  assert.equal(r.safePts,20);
  assert(r.timePts > 20 && r.timePts < 40);
}

// 合流する全出発駅で、実際に描く相手の最後尾とメニューの発車目安、信号を照合する。
let merging = 0, heldStandard = 0, heldCustom = 0;
function checkMerges(sim: ReturnType<typeof simulator>, tag: string) {
  const { ctx, route, state: st, clock, game, calls } = sim, from = st.fromIndex;
  const merge = st.recoveryTraffic!.merges.find(m => m.index === from);
  if (!merge) return;
  merging++;
  const train = realTrainFor(route, st.sel.service, from, st.endIndex)!;
  const plan = scheduledOvertakes(route, train, ctx.service!, from, st.endIndex).find(p =>
    p.index === from && p.encounter.role === 'passing' && p.encounter.departure - 3 === route.startClock + merge.approach)!;
  const exit = overtakeZone(route, from)!.outTo + 5;
  const tail = (at: number) => encounterMotion(plan, at)!.head - plan.length;
  // 標準と、合流の直前・最中・直後を含む分指定。10分は下の全出発駅検査にも含める。
  const dep = departureTime(route, from);
  const near = RECOVERY_DELAYS.filter(d => dep + d >= merge.approach - 60 && dep + d <= merge.clear + 60);
  for (const sec of [undefined, ...near]) {
    ctx.actions.quitToTitle();
    ctx.actions.selectRecoveryDelay(sec);
    const shouldHold = clock() >= plan.encounter.departure - 3 && tail(clock()) <= exit;
    const expected = departureConflict(st, from, st.t)?.clear ?? st.t;
    assert.equal(st.originSignalWait, sec && shouldHold ? expected - st.t : 0, tag);
    if (shouldHold) {
      if (sec == null) heldStandard++;
      else heldCustom++;
    }
    ctx.actions.startOrRetry();
    ctx.actions.setNotch(1);
    for (let k = 0; k < 1800 && st.state === 'dwell'; k++) {
      if (shouldHold && tail(clock()) <= exit) assert.equal(st.signals[st.nextSignal], 'R', tag);
      game.update(.05);
    }
    assert.equal(st.state, 'run', tag);
    assert.equal(st.doors, 'closed', tag);
    assert.notEqual(st.signals[st.nextSignal], 'R', tag);
    assert(Math.abs(st.t - expected) < .16, tag);
    if (shouldHold) assert(tail(clock()) > exit, tag);
    assert.equal(calls.length, 0, tag);
  }
}

// 通常入口の各方向・時間帯・種別・出発駅について、最大設定で扉と信号を無視せず発車できるか。
const seen = new Set<string>();
let origins = 0, exchanges = 0, dynamic = 0, fixed = 0, pairs = 0;
for (const line of LINES) for (const time of ['morning','noon','evening','night'] as const) for (const dir of line.dirs) {
  const menu = dispatchMenu(line, time, dir.id);
  for (const {id: service} of menu.services) {
    const id = menu.preferred(service).id, key = [id,time,service].join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    const route = structuredClone(ROUTES[id]);
    route.timeOfDay = time;
    const sel = { stageId:'all', service, routeId:id, mode:'recovery' as const, recoveryDelay:600, vehicles:{} };
    createState(route, sel);
    const stages = stagesOf(route);
    pairs += stages.length;
    // 目的地を最も遠くにして、運転開始時に使う信号・途中の待避も初期化する。
    for (const {from, id:stageId} of new Map(stages.map(stage => [stage.from,stage])).values()) {
      const st = createState(route, {...sel,stageId});
      const sim = simulator(route,st,time);
      const {ctx,game,calls,banners} = sim;
      const tag = key + '/' + route.stations[from].name;
      assert.equal(st.fromIndex,from,tag);
      assert.equal(st.t, departureTime(route,from) + 600,tag);
      const exchange = route.meets?.some(m => m.station === from);
      origins++;
      if (exchange) exchanges++;
      if (waitsAt(route,serviceOf(route,service),from).length) dynamic++;
      if (st.timedWaits.some(w => w.index === from)) fixed++;
      ctx.actions.startOrRetry();
      assert.equal(st.overtake,null,tag);
      assert(!st.timedWaits.some(w => w.index === from),tag);
      assert.equal(waitingTrafficSample(ctx),undefined,tag);
      if (exchange) assert.equal(st.signals[st.nextSignal],'R',tag);
      ctx.actions.setNotch(1);
      const start = st.train.s;
      for (let k = 0; k < 1800 && st.state === 'dwell'; k++) {
        assert.equal(st.train.s,start,tag);
        game.update(.05);
      }
      assert.equal(st.state,'run',tag);
      assert.equal(st.doors,'closed',tag);
      assert.notEqual(st.signals[st.nextSignal],'R',tag);
      assert.equal(calls.length,0,tag);
      assert(!banners.some(b => /待ち合わせ|通過待ち/.test(b)),tag);
      assert(st.t >= departureTime(route,from) + 600 - .001,tag);
      game.update(.05);
      assert(st.train.v > 0,tag);
      checkMerges(sim, tag);
    }
  }
}
console.log('最大設定の発車検査', { choices:seen.size, pairs, origins, exchanges, dynamic, fixed });
assert.deepEqual([seen.size, pairs, origins, exchanges, dynamic, fixed], [101, 5928, 841, 8, 29, 12]);
console.log('先行列車が合流する駅での発車検査', { merging, heldStandard, heldCustom });
assert.deepEqual([merging, heldStandard, heldCustom], [84, 15, 84]);
