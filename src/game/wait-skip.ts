// 開扉した自車が後続を待つ間の、見どころと案内のない部分だけを進める。
import { DEPARTURE_CALL_LEAD, TIMED_APPROACH_LEAD } from '../audio/waiting-platform';
import { waitingTrafficSample } from '../audio/waiting-traffic';
import type { Sfx } from '../audio/sfx';
import type { GameContext } from '../core/context';
import { nextPasserIn } from './overtake';

export const WAIT_SPEED = 8;
const MARGIN = 2; // 接近・発車案内、次の後続出現より手前で等速に戻す [s]
const CONNECTION_MARGIN = 10; // 接続相手の到着直後と発車直前を残す [s]
const MIN_WINDOW = 10; // 離脱音後に数秒しか余裕がない駅でボタンを点滅させない

type Target = 'approach' | 'connection' | 'departure';
interface WaitWindow { target: Target; until: number }

export function createWaitSkip(ctx: GameContext, sound: Pick<Sfx, 'announcementsBusy'>) {
  const { state: st, route, events } = ctx;
  let openedAt = Infinity;
  let active: WaitWindow | undefined;
  const cancel = () => { active = undefined; };
  const reset = () => { cancel(); openedAt = Infinity; };
  events.on('reset', reset);
  events.on('stateChange', reset);
  events.on('doorOpen', () => { openedAt = st.t; });
  events.on('pause', cancel);
  events.on('notch', cancel);
  events.on('platformAnnouncement', cancel);

  function eligible() {
    return st.state === 'dwell' && !st.paused && ctx.cameraMode !== 'replay' && st.target < st.endIndex
      && st.doors === 'open' && st.train.v === 0 && st.train.notch <= 0 && st.ats.state === 'normal'
      && st.t >= openedAt + 5 && !sound.announcementsBusy;
  }

  function available(): WaitWindow | undefined {
    if (!eligible()) return;
    let until = st.t + st.dwellT - DEPARTURE_CALL_LEAD - MARGIN;
    if (until - st.t < MIN_WINDOW) return;
    let target: Target = 'departure';
    const o = st.overtake;
    const dynamic = o?.station === st.target && o.localStopped;
    if (dynamic && !o.cleared) {
      // 1本目は停車の数秒後に案内が始まる。最後尾がホームを出るまで等速。
      if (o.head - o.len <= route.stations[st.target].platform.to) return;
      const next = st.t + nextPasserIn(route, ctx.service, o) - MARGIN;
      if (next < until) { until = next; target = 'approach'; }
    }
    let timed = false;
    for (const w of st.timedWaits) {
      if (w.index !== st.target || w.clear <= openedAt) continue;
      timed = true;
      if (st.t >= w.platformClear) continue;
      const before = w.entry - TIMED_APPROACH_LEAD;
      if (st.t < before) {
        if (before - MARGIN < until) { until = before - MARGIN; target = 'approach'; }
      } else {
        // 接近から離脱までの例外は、長い接続停車の中ほどだけ。通過にはこの区間がない。
        const now = route.startClock + st.t;
        if (now < w.encounter.arrival + CONNECTION_MARGIN) return;
        const leaving = w.encounter.departure - route.startClock - CONNECTION_MARGIN;
        if (leaving < until) { until = leaving; target = 'connection'; }
      }
    }
    if ((!dynamic && !timed) || until - st.t < MIN_WINDOW || waitingTrafficSample(ctx)) return;
    return { target, until };
  }

  return {
    get active() { return !!active; },
    get target() { return (active ?? available())?.target; },
    toggle() { active = active ? undefined : available(); },
    /** 最後に必ず通常フレームが1回ある。経過時刻を直接書き換えず、余りは次回へ持ち越さない。 */
    extraSteps(dt: number, step: () => void) {
      if (!active || dt <= 0) return;
      for (let i = 1; i < WAIT_SPEED && active; i++) {
        if (!eligible() || st.t + dt > active.until) { cancel(); break; }
        step();
      }
      if (active && st.t + dt >= active.until) cancel();
    },
  };
}

export type WaitSkip = ReturnType<typeof createWaitSkip>;
