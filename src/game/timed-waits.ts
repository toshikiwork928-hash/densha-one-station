// 動的な普通車の待避とは別に、実ダイヤの時刻で動く後続列車の待ち合わせを扱う。
import { hashSeed, scheduledConsist } from '../route/oncoming-stops';
import type { RealTrain, StationEncounter } from '../route/real-diagram';
import { carLenOf, loopZone, playerPathLat, stationPassingPaths, stationStopS } from '../route/service';
import type { Route, ServiceSpec } from '../route/types';

/** 駅の着発秒から停止位置までの距離を逆算する。減速・加速中は等加速度、それより外側は等速。 */
function distanceFromStop(seconds: number, acceleration: number, speed: number) {
  const accelerating = Math.min(seconds, speed / acceleration);
  return .5 * acceleration * accelerating ** 2 + speed * (seconds - accelerating);
}

export function encounterMotion(plan: { encounter: StationEncounter; stop: number }, clock: number) {
  const { arrival, departure, role, dest, station } = plan.encounter;
  const seconds = clock - arrival;
  const speed = (role === 'passing' ? 45 : 80) / 3.6;
  if (arrival === departure) return { head: plan.stop + speed * seconds, doors: false };
  if (seconds < 0) return { head: plan.stop - distanceFromStop(-seconds, .85, speed), doors: false };
  if (clock <= departure) return { head: plan.stop, doors: clock < departure - 3 };
  if (dest === station) return null;
  return { head: plan.stop + distanceFromStop(clock - departure, .75, speed), doors: false };
}

/** 他列車の先頭が指定位置に到達する時計 [0時からの秒]。描画と同じ運動を使う。 */
export function encounterCrossing(plan: Parameters<typeof encounterMotion>[0], s: number,
                                  from = plan.encounter.departure, to = from + 90): number {
  let lo = from, hi = to;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if ((encounterMotion(plan, mid)?.head ?? Infinity) < s) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface TimedWait {
  index: number;
  no: string;
  signal: number;
  /** ゲーム時刻。通過側に進路を開ける／先頭が出発信号を通る／最後尾が出口を抜ける。 */
  approach: number;
  passing: number;
  clear: number;
  text: string;
  /** 放送・通過音も、描画と同じ列車の位置を使う。時刻は運転開始時計に対する秒。 */
  encounter: StationEncounter;
  stop: number;
  length: number;
  entry: number;
  platformClear: number;
}

/** 描画側と同じ編成・速度曲線で信号の開通時刻を求める。選択した終了駅では発車しない。 */
export function timedWaits(route: Route, train: RealTrain | null, service: ServiceSpec | undefined,
                           from: number, to: number): TimedWait[] {
  if (!train?.encounters || !service) return [];
  const clock = route.startClock;
  return train.encounters.flatMap(encounter => {
    if (encounter.role !== 'waiting') return [];
    const index = route.stations.findIndex(s => s.name === encounter.station);
    if (index <= 0 || index < from || index >= to || service.waits?.some(w => w.station === index)) return [];
    const station = route.stations[index], zone = loopZone(station);
    if (!zone || !station.enterLoop || station.pass) return [];
    const arrival = clock + station.scheduledArrival;
    if (encounter.departure < arrival || encounter.departure >= arrival + (station.dwell ?? 20)) return [];
    const signal = route.signals?.findIndex(g => g.s > station.stopS) ?? -1;
    if (signal < 0) return [];
    const consist = scheduledConsist(encounter.code, hashSeed(encounter.no), train.to !== 'なんば');
    const stop = stationStopS(route, index, consist), paths = stationPassingPaths(route, index);
    if (!paths || Math.abs(paths.passing(stop) - playerPathLat(route, stop)) < 3.4) return [];
    const length = consist.cars * carLenOf(consist.kind);
    return [timedWaitFor(route, index, signal, zone.outTo, encounter, stop, length, consist.label)];
  });
}

/** 自車が遅着して既に相手が進入している場合も、同じ位置から開通・放送時刻を決める。 */
export function timedWaitFor(route: Route, index: number, signal: number, exit: number, encounter: StationEncounter,
                             stop: number, length: number, label = '後続列車'): TimedWait {
  const station = route.stations[index];
  const crosses = (s: number, from?: number, to?: number) =>
    encounterCrossing({ stop, encounter }, s, from, to) - route.startClock;
  return { index, signal, no: encounter.no, approach: encounter.arrival - route.startClock - 55,
    passing: crosses(route.signals![signal].s), clear: crosses(exit + length + 5),
    encounter, stop, length, entry: crosses(station.platform.from, encounter.arrival - 75, encounter.arrival),
    platformClear: crosses(station.platform.to + length),
    text: station.name + 'で' + label + (encounter.arrival === encounter.departure ? 'の通過待ち' : 'と待ち合わせ') };
}

export function timedWaitText(waits: TimedWait[], index: number, t: number): string {
  const text = waits.filter(w => w.index === index && t < w.clear).map(w => w.text).join('、');
  return text ? text + '。出発信号が進行になるまで待ってください。' : '';
}
