// ゲーム進行: 状態遷移・走行ステップ・停止判定。演出（音・HUD）はイベント経由
import {
  ANNOUNCE_DIST, DOOR_CLOSE_TIME, DOOR_WARNING_LEAD, ORIGIN_DWELL, START_CLOCK, JOINT_INTERVAL, NEAR_DIST, NOTCH_EB, NOTCH_MAX, NOTCH_MIN,
  OVERRUN_FAIL, OVERSPEED_MARGIN, STOP_CONFIRM, STOP_ZONE,
} from '../core/config';
import type { GameActions, GameContext } from '../core/context';
import type { CameraMode } from '../core/events';
import { DEFAULT_PERF, TRAIN_PERF, stepTrain } from '../sim/train';
import { kindsKey, selectableServices, serviceOf } from '../route/service';
import { playerVehicleOptions, selectedFormation, selectedVehicleKind } from '../route/player-vehicles';
import { lineOf } from '../route';
import { dispatchMenu } from '../route/dispatch';
import { createOvertake, waitsAt } from './overtake';
import { timedWaitText } from './timed-waits';
import { updateTimedPlatformCalls } from '../audio/waiting-platform';
import { createMeet } from './meet';
import { createReplay } from './replay';
import { judgeStop, scoreGame } from './scoring';
import { createSignalSystem } from './signals';
import { saveSelection } from './selection';
import { departureTime, isFinalStop, nextStopIndex, resetState, stagesOf, type GameMode, type GameStateName, type Selection } from './state';
import { limitChanges } from '../route/speed-limits';
import { customRecovery, delayText, departureConflict, recoveryDelay } from './recovery';

const MIN_DWELL = 10; // 遅着時でも最低これだけ停車 [s]
const MODES: GameMode[] = ['normal', 'recovery', 'timeOnly'];

export interface Game {
  actions: GameActions;
  /** 1フレーム進める（main のループから呼ぶ） */
  update(dt: number): void;
}

export function createGame(ctx: GameContext, changeRoute?: (selection: Selection) => boolean): Game {
  const { route, track, events } = ctx;
  const st = ctx.state;

  const setState = (to: GameStateName) => {
    const from = st.state;
    if (from === to) return;
    st.state = to;
    events.emit('stateChange', { from, to });
  };
  const banner = (text: string, sec = 3) => events.emit('banner', { text, sec });

  // カメラ: 0 = 運転台, 1 = 俯瞰追従, 2 = 前方斜め, 3 = 編成全景, 4 = ホーム定点
  // （camera.ts が 'outside' の連続で切替）
  let camCycle = 0;
  function setCamera(mode: CameraMode) {
    if (mode !== 'outside') camCycle = 0;
    ctx.cameraMode = mode;
    events.emit('cameraMode', { mode });
  }

  const meet = createMeet(ctx);
  const signals = createSignalSystem(ctx, () => setNotch(NOTCH_EB, true), meet);
  const replay = createReplay(ctx, setCamera);
  const overtake = createOvertake(ctx);

  /** 種別の反映（route は resetState が書き換え済み）。変わったら描画側へ通知 */
  let appliedService = '';
  function syncService() {
    ctx.service = serviceOf(route, st.sel.service);
    // 12000系混成は指定席側の性能を編成全体へ適用する。
    const perfKind = ctx.service?.id === 'southern' && ctx.service.unitKinds?.includes('southern-12000')
      ? 'southern-12000' : ctx.service?.kind;
    ctx.trainEnv.perf = perfKind ? TRAIN_PERF[perfKind] : DEFAULT_PERF;
    const key = ctx.service ? `${ctx.service.id}:${kindsKey(ctx.service)}:${ctx.service.units.join('+')}` : '';
    if (ctx.service && key !== appliedService) {
      appliedService = key;
      events.emit('serviceChange', { service: ctx.service });
    }
  }

  function reset() {
    setPaused(false);
    replay.stop();
    resetState(st, route);
    signals.reset();
    syncService();
    events.emit('reset');
  }

  /** 一時停止: 運転・停車中のみ（リプレイ・タイトル・結果では不可）。停止中は update() が何も進めない */
  const canPause = () => (st.state === 'run' || st.state === 'dwell') && ctx.cameraMode !== 'replay' && !replay.active;
  function setPaused(paused: boolean, reason: 'user' | 'hidden' = 'user') {
    if (paused && !canPause()) return;
    if (st.paused === paused) return;
    st.paused = paused;
    events.emit('pause', { paused, reason });
  }
  /** 一時停止中にプレイを中断してタイトルへ（記録は残さない） */
  function quitToTitle() {
    const from = st.state;
    if (from !== 'run' && from !== 'dwell') return;
    reset(); // 一時停止の解除（音の再開）・状態の初期化を含む
    setCamera('cab');
    events.emit('stateChange', { from, to: 'title' });
  }

  function setNotch(n: number, force = false) {
    n = Math.max(NOTCH_MIN, Math.min(NOTCH_MAX, n));
    // ATS 非常制動中は EB 固定
    if (!force && st.ats.state === 'brake') n = NOTCH_EB;
    if (n === st.train.notch) return;
    const prev = st.train.notch;
    st.train.notch = n;
    events.emit('notch', { notch: n, prev });
  }

  function dropExpiredWaits() {
    // 既に分岐器を通り抜けた相手を、自車の発車放送でも待避扱いにしない。
    if (customRecovery(st)) st.timedWaits = st.timedWaits.filter(w => w.index !== st.target || st.t < w.clear);
  }

  function startOrRetry() {
    if (!ctx.assetsReady || st.paused) return;
    if (st.state === 'run' || st.state === 'dwell') return;
    if (replay.active) { replay.stop(); return; }
    events.emit('start');
    if (st.state === 'result') reset();
    if (ctx.cameraMode === 'replay') setCamera('cab');
    // 始発駅はドアを開けて停車中から。戸閉め → 閉まり切ったら力行で発車
    const from = st.fromIndex, sta = route.stations[from];
    st.target = from;
    // 分指定時は、過ぎた待避時間をもう一度足さず、指定した遅発時刻から戸扱いだけ戻す。
    // 実時計のない単線の交換は従来どおり、相手の到着を待つ。
    const exchange = route.meets?.some(m => m.station === from);
    const waits = exchange || st.timedWaits.some(w => w.index === from) || waitsAt(route, ctx.service, from).length > 0;
    const dwell = waits && (!customRecovery(st) || exchange)
      ? Math.max(ORIGIN_DWELL, departureTime(route, from) - DOOR_CLOSE_TIME - sta.scheduledArrival) : ORIGIN_DWELL;
    st.t -= dwell + DOOR_CLOSE_TIME;
    st.dwellT = dwell;
    st.doors = 'open';
    setState('dwell');
    dropExpiredWaits();
    // 待ち合わせ・行き違いの案内は「発車待ち」案内に上書きされないよう1つにまとめる
    const waitMsg = waits ? [overtake.onArrive(from, true), timedWaitText(st.timedWaits, from, st.t), meet.onArrive(from, true)].filter(Boolean).join(' ') : '';
    if (waits || st.recoveryTraffic) signals.update(0, false);
    events.emit('doorOpen', { index: from, station: sta });
    const conflict = departureConflict(st, from, st.t + dwell + DOOR_CLOSE_TIME);
    const late = st.lateStart > 0 ? `${delayText(st.lateStart)}遅れで発車予定。` : '';
    if (conflict) banner(`${sta.name}　先行列車が分岐器を抜けるまで出発信号は停止`, 5);
    else if (waitMsg) banner(late + waitMsg, 5);
    else banner(`${sta.name}　${late || '発車待ち。'}戸閉め後、出発信号を確認して力行`, 4);
  }

  function finish() {
    setState('result');
    events.emit('result', scoreGame(st));
  }

  /** 停車駅で停止確定（または失格） */
  function arrive(kind: 'stop' | 'overrun') {
    const index = st.target, station = route.stations[index];
    const judgement = judgeStop(route, st, index, kind);
    st.stops.push(judgement);
    const final = kind === 'overrun' || isFinalStop(route, index, st);
    events.emit('arrive', { index, station, judgement, final });
    if (final) { finish(); return; }
    // 途中駅: ドア開 → 定刻に閉まり切るよう戸閉め（遅着なら最低停車時間）→ 閉まり切ったら力行で発車
    st.dwellT = Math.max(MIN_DWELL, departureTime(route, index) - DOOR_CLOSE_TIME - st.t);
    st.stopTimer = 0;
    st.doors = 'open';
    setState('dwell');
    dropExpiredWaits();
    events.emit('doorOpen', { index, station });
    overtake.onArrive(index);
    const wait = timedWaitText(st.timedWaits, index, st.t);
    if (wait) banner(wait, 5);
    meet.onArrive(index);
    if (wait || st.overtake?.station === index || st.recoveryTraffic) signals.update(0, false);
  }

  function depart() {
    const from = st.target;
    st.target = nextStopIndex(route, from);
    setState('run');
    banner(from === st.fromIndex && st.stops.length === 0 && st.lateStart > 0 ? '出発。安全を優先して回復運転' : '出発進行！', 2);
    events.emit('depart', { index: from, station: route.stations[from] });
  }

  function updateDwell(dt: number) {
    st.t += dt;
    overtake.update(dt);
    meet.update(dt);
    signals.update(dt, false);
    const sta = route.stations[st.target];
    if (st.doors === 'open') {
      updateTimedPlatformCalls(ctx);
      // 遅着しても、最後の待避相手がホームを抜ける前に戸閉め予告を始めない。
      const o = st.overtake;
      if (o?.station === st.target && o.localStopped && !o.cleared &&
          (o.head - o.len < sta.platform.to || waitsAt(route, ctx.service, st.target)[o.seq + 1])) {
        st.dwellT = Math.max(st.dwellT, 15);
      }
      st.dwellT -= dt;
      const warned = 'doorWarning:' + st.target;
      if (st.dwellT <= DOOR_WARNING_LEAD && !st.flags[warned]) {
        st.flags[warned] = true;
        events.emit('doorWarning', { index: st.target, station: sta });
      }
      if (st.dwellT > 0) return;
      st.doors = 'closing';
      st.doorCloseT = DOOR_CLOSE_TIME;
      events.emit('doorClose', { index: st.target, station: sta });
      return;
    }
    if (st.doors === 'closing') {
      // 戸閉め中は力行しても動かない
      if (st.train.notch > 0 && !st.flags['closing' + st.target]) { st.flags['closing' + st.target] = true; banner('戸閉め中。戸閉灯の点灯を待て', 2); }
      if ((st.doorCloseT -= dt) > 0) return;
      st.doors = 'closed';
      events.emit('doorsClosed', { index: st.target, station: sta });
      banner(st.signals[st.nextSignal] === 'R' ? '戸閉め よし。出発信号の進行を待て' : '戸閉め よし。出発信号を確認して力行で発車', 3);
      return;
    }
    if (st.train.notch <= 0) return;
    const n = st.nextSignal;
    if (n >= 0 && st.signals[n] === 'R') {
      if (!st.flags['waitR' + st.target]) { st.flags['waitR' + st.target] = true; banner('出発信号 停止現示。進行を待て', 2.5); }
      return;
    }
    depart();
  }

  /** 通過駅の処理（通過判定・誤停車） */
  let passStopT = 0;
  function checkPassStations(dt: number) {
    const tr = st.train, f = st.flags;
    route.stations.forEach((sta, i) => {
      if (!sta.pass || i <= st.fromIndex || i >= st.endIndex) return;
      const remain = sta.stopS - tr.s;
      if (!f['pann' + i] && remain < ANNOUNCE_DIST && remain > 0) { f['pann' + i] = true; banner(`次は ${sta.name} 通過`, 3); }
      const onPlat = tr.s > sta.platform.from && tr.s - route.trainLength < sta.platform.to;
      const heldBySignal = st.nextSignal >= 0 && st.signals[st.nextSignal] === 'R';
      if (onPlat && tr.v === 0 && !f['ws' + i] && !heldBySignal) {
        if ((passStopT += dt) > 1.5) { f['ws' + i] = true; st.penalties.wrongStop++; banner(`${sta.name} は通過駅！（減点）`, 3); }
      } else if (!onPlat || tr.v > 0) passStopT = 0;
      if (!f['passed' + i] && tr.s - route.trainLength > sta.platform.to) {
        f['passed' + i] = true;
        const delay = st.t - sta.scheduledArrival;
        st.passes.push({ index: i, delay, t: st.t, wrongStop: !!f['ws' + i] });
        banner(`${sta.name} 通過（${delay >= 0 ? '+' : ''}${delay.toFixed(0)}秒）`, 2);
      }
    });
  }

  function step(dt: number) {
    const tr = st.train, n = tr.notch;
    ctx.trainEnv.gradePermil = track.gradeAt(tr.s);
    const lastS = tr.s, f = st.flags;
    if (stepTrain(tr, ctx.trainEnv, dt)) {
      st.notchAtStop = n;
      events.emit('stop', { s: tr.s, notch: n });
    }
    st.t += dt;
    overtake.update(dt);
    meet.update(dt);
    signals.update(dt, true);

    // 速度超過（線路の制限と信号現示の制限の低い方）
    const vk = tr.v * 3.6, lim = Math.min(track.limitAt(tr.s), st.sigLimit);
    if (vk > lim + OVERSPEED_MARGIN) {
      st.overspeed += dt; st.beepT -= dt;
      if (st.beepT <= 0) { events.emit('alarm', { kind: 'overspeed' }); st.beepT = .5; }
      if (!st.overspeedActive) {
        banner('速度超過！ 減速せよ', 2); st.overspeedActive = true;
        events.emit('overspeed', { active: true, limit: lim, kmh: vk });
      }
    } else if (st.overspeedActive) {
      st.overspeedActive = false;
      events.emit('overspeed', { active: false, limit: lim, kmh: vk });
    }
    if (n === NOTCH_EB && tr.v > 0 && st.ats.state !== 'brake') st.eb = true;

    // レール継ぎ目
    const j = Math.floor(tr.s / JOINT_INTERVAL);
    if (j !== st.lastJoint) { st.lastJoint = j; events.emit('jointPass', { v: tr.v, s: tr.s }); }
    events.emit('tick', { dt, train: tr });

    const changes = limitChanges(route);
    for (const c of changes) {
      if (c.s > lastS && c.s <= tr.s && c.kmh > c.previous) {
        const released = c.kmh === route.lineLimit && st.sigLimit >= c.kmh;
        banner(released ? '制限解除' : `ここから ${Math.min(c.kmh, st.sigLimit)}km/h`, 2);
        if (released) events.emit('limitNotice', { kind: 'end', kmh: c.previous, from: c.s, to: c.s });
      }
      if (c.notice == null || tr.s < c.notice || tr.s >= c.s || st.flags['pre' + c.s]) continue;
      st.flags['pre' + c.s] = true;
      banner(`この先 ${c.label ?? '速度制限'} ${c.kmh}km/h（あと ${Math.ceil(c.s - tr.s)}m）`, 3);
      events.emit('limitNotice', { kind: 'ahead', kmh: c.kmh, from: c.s, to: c.s });
    }

    checkPassStations(dt);

    // 次の停車駅
    if (st.target < 0) return;
    const sta = route.stations[st.target], remain = sta.stopS - tr.s;
    if (!f['ann' + st.target] && remain < ANNOUNCE_DIST) {
      f['ann' + st.target] = true; banner(`次は ${sta.name}、${sta.name}です`, 3.5);
      events.emit('stationApproach', { index: st.target, station: sta, remain, stage: 'announce' });
    }
    if (!f['near' + st.target] && remain < NEAR_DIST) {
      f['near' + st.target] = true; // 距離表示はHUDに集約。接近イベントは放送などに使う。
      events.emit('stationApproach', { index: st.target, station: sta, remain, stage: 'near' });
    }

    if (tr.s > sta.stopS + OVERRUN_FAIL) { arrive('overrun'); return; }
    if (tr.v === 0 && tr.s > sta.stopS - STOP_ZONE) {
      st.stopTimer += dt;
      if (st.stopTimer > STOP_CONFIRM) arrive('stop');
    } else st.stopTimer = 0;
  }

  function select(stageDelta: number, modeDelta: number, serviceDelta = 0) {
    if (st.state !== 'title') return;
    const stages = stagesOf(route);
    const si = Math.max(0, stages.findIndex(s => s.id === st.sel.stageId));
    const mi = Math.max(0, MODES.indexOf(st.sel.mode));
    let service = st.sel.service;
    let stageId = stageDelta ? stages[(si + stageDelta + stages.length) % stages.length].id : st.sel.stageId;
    if (serviceDelta) {
      const line = changeRoute && lineOf(route.id);
      const menu = line && dispatchMenu(line, route.timeOfDay ?? ctx.envState.timeOfDay, route.id);
      const svcs = menu?.services ?? selectableServices(route);
      if (!svcs.length) return;
      const k = Math.max(0, svcs.findIndex(x => x.id === service));
      service = svcs[(k + serviceDelta + svcs.length) % svcs.length].id;
      const dir = menu?.preferred(service);
      if (dir && dir.id !== route.id) {
        changeRoute?.({ ...st.sel, stageId: '', routeId: dir.id, service });
        return;
      }
      // 以前の種別の通過駅・運転区間外の指定は resetState で除く。
      // 途中から始まるコースへの種別変更では最初に推奨の全区間を表示する。
      if (route.fullCourseOnly) stageId = 'all';
    }
    st.sel = { ...st.sel, stageId, mode: MODES[(mi + modeDelta + MODES.length) % MODES.length], service };
    reset();
    saveSelection(st.sel);
  }

  /** 時間帯に合わせて始発時刻とダイヤ（待避・追い越しのパターン、時刻表）を変える（タイトル・結果画面のときのみ。走行中は変えない） */
  function syncClock(e?: { timeOfDay: keyof typeof START_CLOCK }) {
    const tod = e?.timeOfDay ?? ctx.envState.timeOfDay; // 環境側より先に呼ばれるので payload を優先
    const c = START_CLOCK[tod] ?? START_CLOCK.noon;
    if (route.timeOfDay === tod || (st.state !== 'title' && st.state !== 'result')) return;
    route.startClock = c; // 実ダイヤのあるコースは reset（resetState → applyRealDiagram）が実際の列車の発車時刻にする
    route.timeOfDay = tod;
    const line = changeRoute && lineOf(route.id);
    if (changeRoute && line && st.state === 'title') {
      const dir = dispatchMenu(line, tod, route.id).preferred(st.sel.service);
      if (dir && dir.id !== route.id && changeRoute({ ...st.sel, stageId: '', routeId: dir.id })) return;
    }
    if (st.state === 'title') { reset(); saveSelection(st.sel); } // 時間帯で種別や停車駅が変わる場合も反映
  }
  events.on('envChange', syncClock);

  const actions: GameActions = {
    setNotch,
    notchStep: d => setNotch(st.train.notch + d),
    notchOff: () => setNotch(0),
    emergency: () => setNotch(NOTCH_EB),
    startOrRetry,
    canControl: () => (st.state === 'run' || st.state === 'dwell') && !st.paused,
    atsAck: () => { if ((st.state === 'run' || st.state === 'dwell') && !st.paused) signals.ack(); },
    canPause: () => canPause() || st.paused,
    togglePause: () => setPaused(!st.paused),
    setPaused,
    quitToTitle,
    cycleCamera: () => {
      if (replay.active || st.paused) return;
      camCycle = (camCycle + 1) % 5;
      const mode: CameraMode = camCycle === 0 ? 'cab' : 'outside';
      ctx.cameraMode = mode;
      events.emit('cameraMode', { mode, outsideVariant: camCycle - 1 });
    },
    toTitle: () => {
      if (st.state !== 'result') return;
      reset();
      setCamera('cab');
      events.emit('stateChange', { from: 'result', to: 'title' });
    },
    toggleReplay: () => {
      if (st.state !== 'result') return;
      if (replay.active) replay.stop(); else replay.start();
    },
    selectStage: d => select(d, 0),
    selectMode: d => select(0, d),
    selectRecoveryDelay(seconds) {
      if (st.state !== 'title' || st.sel.mode !== 'recovery') return;
      st.sel.recoveryDelay = recoveryDelay(seconds);
      reset();
      saveSelection(st.sel);
    },
    selectService: d => select(0, 0, d),
    selectVehicle: v => {
      if (st.state !== 'title') return;
      const svc = serviceOf(route, st.sel.service);
      if (!svc) return;
      const kind = v.kind ?? selectedVehicleKind(svc);
      const options = playerVehicleOptions(svc, kind, route);
      const requested = v.units ?? selectedFormation(svc);
      const units = options.formations.find(u => u.length === requested.length && u.every((n, i) => n === requested[i])) ?? options.formations[0];
      const freeKind = options.freeKinds?.find(k => v.freeKind ? k === v.freeKind : svc.unitKinds?.includes(k)) ?? options.freeKinds?.[0];
      st.sel.vehicles = { ...st.sel.vehicles, [svc.id]: { kind, freeKind, units, unitKinds: v.unitKinds } };
      saveSelection(st.sel);
      reset();
    },
  };
  ctx.actions = actions;
  signals.reset();
  syncService();
  syncClock();

  const game: Game = {
    actions,
    update(dt) {
      if (st.paused) return; // 一時停止中: 時刻・信号・待避/行き違い・ATS タイマーを進めない
      if (st.state === 'run') step(dt);
      else if (st.state === 'dwell') updateDwell(dt);
      else if (st.state === 'result' && replay.active) {
        if (replay.update(dt) != null) signals.update(0, false);
      }
    },
  };
  return game;
}
