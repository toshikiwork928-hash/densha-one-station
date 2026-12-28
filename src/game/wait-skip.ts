// 待避駅のポーズ中だけ、まだ見られる場面を運行状態から選ぶ。時刻はすべてゲーム内の相対秒。
import { localConnectionEncounter, namedConnection, timedConnectionService } from '../audio/connection-info';
import { DEPARTURE_CALL_LEAD, TIMED_APPROACH_LEAD } from '../audio/waiting-platform';
import { MAX_DT, ORIGIN_DWELL } from '../core/config';
import type { GameContext } from '../core/context';
import { EventBus } from '../core/events';
import { serviceOf } from '../route/service';
import { createOvertake, remainingOpenTime, waitDwell, waitsAt } from './overtake';

export type WaitTarget = Readonly<{ at: number } & (
  { kind: 'departure' } |
  { kind: 'connection' | 'pass'; scene: 'announcement' | 'arrival' | 'entry'; name: string; no?: string }
)>;

const BEFORE_CALL = 2; // 画面が戻ってから案内まで [s]
const BEFORE_TRAIN = 5; // 案内前に戻れないときは実際の停車・通過線進入の手前 [s]

function stopped(ctx: GameContext) {
  const st = ctx.state;
  return st.paused && st.state === 'dwell' && st.target > 0 && st.target < st.endIndex &&
    ctx.cameraMode !== 'replay' && st.doors === 'open' && st.train.v === 0 &&
    st.train.notch <= 0 && st.ats.state === 'normal' && !st.flags['doorWarning:' + st.target];
}

/** 動的待避では元ダイヤの着時刻がそのまま使えない。後続の状態と通知先だけを分離し、
 *  実際の加減速・案内・2本目の出現・戸閉め延長を同じ刻みで先読みする。 */
function forecast(ctx: GameContext, add: (target: WaitTarget) => boolean): number | undefined {
  const { state: st, route, service } = ctx, index = st.target;
  const copy = { ...st, overtake: { ...st.overtake! }, flags: { ...st.flags } };
  const events = new EventBus(), preview = { ...ctx, state: copy, events };
  const train = createOvertake(preview);
  const station = route.stations[index];
  let offered = -1;
  function offer(scene: 'announcement' | 'arrival' | 'entry') {
    const o = copy.overtake;
    // 1本につき1候補。案内の2秒前が現在・過去なら、まだ見られる停車・進入の場面を探す。
    if (offered === o.seq) return;
    const svc = serviceOf(route, o.passedBy)!;
    const e = localConnectionEncounter(route, index, svc, o.seq, st.fromIndex, st.endIndex);
    if (add({ at: copy.t - (scene === 'announcement' ? BEFORE_CALL : BEFORE_TRAIN),
      kind: o.stopAt == null ? 'pass' : 'connection', scene, no: e?.no,
      name: e ? namedConnection(route, svc, e).name : svc.name })) offered = o.seq;
  }
  events.on('platformAnnouncement', e => offer(e.arrived ? 'arrival' : 'announcement'));
  // 異常な停止位置などで後続が動けないときは、解放時刻を推測して飛ばさない。
  const limit = st.t + st.dwellT + waitDwell(route, index, waitsAt(route, service, index));
  while (!copy.overtake.cleared && copy.dwellT > 0) {
    if (copy.t > limit) return;
    const o = copy.overtake, before = o.head;
    copy.t += MAX_DT;
    train.update(MAX_DT);
    if (o.stopAt == null && before < station.platform.from && o.head >= station.platform.from) offer('entry');
    copy.dwellT = remainingOpenTime(preview, MAX_DT);
  }
  return copy.t + copy.dwellT;
}

function plan(ctx: GameContext, openedAt: number): WaitTarget[] {
  if (!stopped(ctx)) return [];
  const { state: st, route } = ctx, start = route.startClock;
  const dynamic = st.overtake?.station === st.target && st.overtake.localStopped;
  const waits = st.timedWaits.filter(w => w.index === st.target && w.clear > openedAt);
  if (!dynamic && !waits.length) return [];

  const choices: WaitTarget[] = [];
  const add = (target: WaitTarget) => {
    if (Math.floor(start + target.at) <= Math.floor(start + st.t)) return false;
    choices.push(target);
    return true;
  };
  const closeAt = dynamic ? forecast(ctx, add) : st.t + st.dwellT;
  if (closeAt == null) return [];
  for (const w of waits) {
    const e = w.encounter, connection = e.arrival < e.departure;
    const eventAt = connection ? e.arrival - start : w.entry;
    if (eventAt <= st.t || e.svc === 'local') continue;
    const callAt = w.entry - TIMED_APPROACH_LEAD;
    const kind = connection ? 'connection' : 'pass';
    const name = timedConnectionService(route, e).name;
    if (!st.flags['timed-pa:' + w.index + ':' + w.no] &&
        add({ at: callAt - BEFORE_CALL, kind, scene: 'announcement', name, no: w.no })) continue;
    add({ at: eventAt - BEFORE_TRAIN, kind, scene: connection ? 'arrival' : 'entry', name, no: w.no });
  }
  // 通常開始と同じ開扉時間を残す。戸閉めの動作と停止信号の確認はその後。
  const at = closeAt - ORIGIN_DWELL;
  add({ at, kind: 'departure' });
  return choices.filter(t => t.at <= at).sort((a, b) => a.at - b.at);
}

export function createWaitSkip(ctx: GameContext, updateDwell: (dt: number) => void) {
  const { events, state: st } = ctx;
  let openedAt = Infinity;
  let choices: WaitTarget[] = [];
  let active: WaitTarget | undefined;
  let stayPaused = false;
  events.on('doorOpen', () => { openedAt = st.t; });
  events.on('pause', e => { choices = e.paused ? plan(ctx, openedAt) : []; });
  events.on('reset', () => { openedAt = Infinity; choices = []; });

  return {
    get active() { return !!active; },
    targets: () => choices,
    start(target: WaitTarget) {
      // オブジェクトの同一性で直前のポーズ・前回プレイのボタンや二重入力を拒否。
      if (active || !choices.includes(target) || !stopped(ctx) || target.at <= st.t) return false;
      choices = [];
      active = target;
      stayPaused = false;
      events.emit('waitSkip', { from: st.t, to: target.at });
      return true;
    },
    cancel() { active = undefined; },
    hold() { stayPaused = true; },
    /** 途中の光景は表示しない。計算が長い端末では処理を分割し、完了まではポーズを保つ。 */
    advance(traffic: (dt: number) => void, budgetMs = 24): boolean {
      if (!active) return false;
      const deadline = performance.now() + budgetMs;
      while (active && st.t < active.at) {
        const dt = Math.min(MAX_DT, active.at - st.t);
        // 遅着直後の最初の1刻みでは、最低停車秒数に待避の延長がまだ反映されていない。
        if (!stopped(ctx) || remainingOpenTime(ctx, dt) <= DEPARTURE_CALL_LEAD) {
          active = undefined;
          events.emit('pause', { paused: true, reason: stayPaused ? 'hidden' : 'user' });
          return false;
        }
        updateDwell(dt);
        traffic(dt);
        if (performance.now() >= deadline) return true;
      }
      active = undefined;
      if (stayPaused) events.emit('pause', { paused: true, reason: 'hidden' });
      else ctx.actions.setPaused(false);
      return false;
    },
  };
}
