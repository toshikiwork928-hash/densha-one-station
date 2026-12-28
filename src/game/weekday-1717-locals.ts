import type { StationEncounter } from '../route/real-diagram';

const time = (hour: number, minute: number, second: number) => (hour * 60 + minute) * 60 + second;

/**
 * 1717に先行する3本。南海電鉄の平日ダイヤ検索で行先・着発分を照合（docs/weekday-rush.md）。
 * 公開されない秒は描画用に補う。自車の時刻・信号判定、粉浜の並走車には使わない。
 */
export const EXPRESS_1717_LOCALS: readonly StationEncounter[] = [
  { station: '浜寺公園', no: '7005', dest: '関西空港',  arrival: time(18, 12, 25), departure: time(18, 18,  4), role: 'passing', svc: 'local', code: 'L' },
  { station: '泉大津',   no: '6705', dest: 'みさき公園', arrival: time(18, 18, 25), departure: time(18, 23, 20), role: 'passing', svc: 'local', code: 'L' },
  { station: '貝塚',     no: '6601', dest: '樽井',       arrival: time(18, 29, 20), departure: time(18, 32, 20), role: 'passing', svc: 'local', code: 'L' },
];
