import type { GameContext } from '../core/context';
import type { EventMap } from '../core/events';
import { timedConnectionService } from './connection-info';
import { arrivedCall, connectingCall } from './platform-text';

export type WaitingCall = EventMap['platformAnnouncement'];

/** 案内開始までの余裕 [s]。待避中の早送りも同じ境界で止める。 */
export const TIMED_APPROACH_LEAD = 14; // 後続のホーム進入前
export const DEPARTURE_CALL_LEAD = 14; // 自車の戸閉め開始前

/** 時刻指定の待避は描画と同じ相手列車を使う。自車が降車・採点・走行中なら他列車を案内しない。 */
export function updateTimedPlatformCalls(ctx: GameContext) {
  const { state: st, route, events } = ctx;
  if (st.state !== 'dwell' || st.doors !== 'open' || st.train.v !== 0 || st.target >= st.endIndex) return;
  for (const [seq, wait] of st.timedWaits.entries()) {
    const { index, encounter: e, no } = wait;
    if (index !== st.target || e.svc === 'local') continue;
    const now = route.startClock + st.t;
    const service = timedConnectionService(route, e);
    const key = 'timed-pa:' + index + ':' + no;
    const arriving = e.arrival < e.departure;
    const withinLead = st.t >= wait.entry - TIMED_APPROACH_LEAD && (arriving ? now < e.arrival - 2 : st.t < wait.entry);
    const arrived = arriving && now >= e.arrival && now < e.departure - .25;
    if (!st.flags[key] && withinLead) {
      st.flags[key] = true;
      events.emit('platformAnnouncement', { station: index, seq, timedNo: no,
        ...connectingCall(route, index, service, e) });
    }
    if (!st.flags[key + ':arrived'] && arrived) {
      st.flags[key + ':arrived'] = true;
      events.emit('platformAnnouncement', { station: index, seq, timedNo: no,
        ...arrivedCall(route, index, service, e) });
    }
  }
}

export function waitingCallEligible(ctx: GameContext, call: WaitingCall) {
  const { state: st, route } = ctx;
  if (st.state !== 'dwell' || st.paused || st.doors !== 'open' || st.train.v !== 0 ||
      st.target !== call.station || st.target >= st.endIndex) return false;
  if (call.timedNo) {
    const wait = st.timedWaits[call.seq];
    if (!wait || wait.no !== call.timedNo || wait.index !== call.station) return false;
    const e = wait.encounter, now = st.t + route.startClock;
    return call.arrived ? now >= e.arrival && now < e.departure
      : e.arrival < e.departure ? now < e.arrival : st.t < wait.entry;
  }
  const o = st.overtake;
  return !!o?.localStopped && !o.cleared && o.passedBy !== 'local' && o.station === call.station && o.seq === call.seq
    && (call.arrived ? o.stage === 'stopped' : o.stage !== 'stopped' && o.stage !== 'accel' && o.head < route.stations[call.station].stopS);
}
