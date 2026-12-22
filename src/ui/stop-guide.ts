import { OVERRUN_FAIL } from '../core/config';
import { STOP_FULL_CREDIT_M } from '../game/scoring';
import type { GameMode, GameStateName } from '../game/state';

export const STOP_GUIDE_NEAR_M = 50;
export const stopGuideNear = (d: number, state: GameStateName) => d <= STOP_GUIDE_NEAR_M || state === 'dwell';

export type BrakeGuideKind = 'none' | 'warning' | 'stop';
/** Only a scheduled stop may replace the journey-distance panel. A speed/ATS
 * warning alone (including a red signal) is not a station stop. */
export function stopHudVisibility(active: boolean, distance: number, state: GameStateName, hasPass: boolean, braking: BrakeGuideKind) {
  const station = active && !hasPass;
  const precise = station && stopGuideNear(distance, state);
  const central = station && (precise || braking === 'stop');
  return { precise, central, journey: active && !central };
}

export function stopGuideView(distance: number, state: GameStateName, speed: number, stopTimer: number, mode: GameMode) {
  const near = stopGuideNear(distance, state);
  const from = STOP_GUIDE_NEAR_M, past = OVERRUN_FAIL;
  const position = (d: number) => Math.max(0, Math.min(100, (from - d) / (from + past) * 100));
  const scored = mode !== 'timeOnly';
  const inRange = scored && Math.abs(distance) <= STOP_FULL_CREDIT_M;
  const stopped = state === 'dwell';
  const label = stopped ? '停車中' : state === 'result' ? '判定' : speed === 0 && stopTimer > 0 ? '停車確認中'
    : distance < -STOP_FULL_CREDIT_M ? '停止位置を超過' : near ? '停止位置まで' : '次の停車';
  const rounded = !near ? Math.round(Math.abs(distance)).toLocaleString('ja-JP') : Math.abs(distance).toFixed(2);
  // 正は行き過ぎ。停車確定までは手前を通常の残距離として表示する。
  const prefix = distance < -.005 ? '+' : (stopped || state === 'result') && distance > .005 ? '−' : '';
  return { near, from, past, position, scored, inRange, label, value: `${prefix}${rounded} m`, over: distance < -STOP_FULL_CREDIT_M };
}
