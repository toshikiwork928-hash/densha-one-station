// DOM 取得ヘルパ
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} がありません`);
  return el as T;
};

export const fmtClock = (sec: number): string => {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const clockTenths = (sec: number) => Math.round(sec * 10);

/** 停止確定時は定刻差と同じ0.1秒単位に丸める。分の繰り上がりも時計欄と結果で共通。 */
export function fmtClockTenths(sec: number): string {
  const tenths = clockTenths(sec);
  return fmtClock(tenths / 10) + '.' + tenths % 10;
}

/** 表示用の時刻差 [s]。差だけを丸めると、0.05秒の境界で時計とずれる。 */
export function displayedClockDifference(now: number, scheduled: number): number {
  return (clockTenths(now) - clockTenths(scheduled)) / 10;
}
