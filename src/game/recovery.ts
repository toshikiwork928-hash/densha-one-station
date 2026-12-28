import type { GameState } from './state';

/** 秒数を保存する。未設定・選択肢にない値は従来の区間別設定。 */
export const RECOVERY_DELAYS = Array.from({ length: 10 }, (_, i) => (i + 1) * 60);
export function recoveryDelay(value: unknown): number | undefined {
  return typeof value === 'number' && RECOVERY_DELAYS.includes(value) ? value : undefined;
}

export const customRecovery = (st: GameState) => st.sel.mode === 'recovery' && st.sel.recoveryDelay != null;

/** 発車可能になるまでに合流する先行列車。メニューの目安と実際の信号を同じ時計で判定する。 */
export function departureConflict(st: GameState, index: number, earliest: number) {
  return st.recoveryTraffic?.merges.find(m => m.index === index && earliest >= m.approach && st.t < m.clear);
}

/** 発車目安からの回復量。早着分は含めない。負なら遅れが拡大した。 */
export const regainedSeconds = (initial: number, delay: number, originSignalWait = 0) =>
  initial + originSignalWait - Math.max(0, delay);

/** 基準は従来の短区間1回分ずつ。通過駅を含めず、定刻を越す回復を求めない。 */
export const recoveryTarget = (initial: number, stops: number) => Math.min(initial, 20 * stops);

/** 分・秒の表示は時刻表の秒を動かさずに整える。 */
export function delayText(seconds: number): string {
  const whole = Math.floor(seconds), min = Math.floor(whole / 60), sec = whole % 60;
  return min ? min + '分' + (sec ? sec + '秒' : '') : sec + '秒';
}
