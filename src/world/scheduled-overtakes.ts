import { overtakeZone, waitsAt } from '../game/overtake';
import { hashSeed, scheduledConsist } from '../route/oncoming-stops';
import type { RealTrain } from '../route/real-diagram';
import { carLenOf, playerPathLat, stationPassingPaths, stationStopS } from '../route/service';
import type { Route, ServiceSpec } from '../route/types';
import { EXPRESS_1717_LOCALS } from './weekday-1717-locals';

/** 実際に待避・追い越しで出会う相手と、その列車が駅で使う走行線。 */
export function scheduledOvertakes(route: Route, train: RealTrain, service: ServiceSpec, from: number, to: number) {
  const timed = train.encounters ?? [];
  // ほかの夕方列車・方向や、自車のダイヤ・進路に影響させない描画用の補足。
  const supplemental = route.timeOfDay === 'evening' && train.no === '1717' && service.id === 'express'
    ? EXPRESS_1717_LOCALS.filter(local => !timed.some(e => e.station === local.station && e.no === local.no)) : [];
  const plans = [...timed, ...supplemental].flatMap(encounter => {
    const index = route.stations.findIndex(s => s.name === encounter.station);
    if (index < from || index > to) return [];
    const paths = stationPassingPaths(route, index);
    if (!paths) return [];
    const station = route.stations[index];
    const consist = scheduledConsist(encounter.code, hashSeed(encounter.no), train.to !== 'なんば');
    const stop = stationStopS(route, index, consist);
    let lane = encounter.role === 'passing' ? paths.waiting : paths.passing;
    if (station.name === '泉佐野') {
      // 空港線に直通する列車は外側を使う。本線の普通は、自車が使わない側で優等と接続する。
      if (encounter.svc === 'airport' || encounter.svc === 'limited' || encounter.dest === '関西空港') {
        lane = paths.waiting;
      } else if (encounter.svc === 'local') {
        lane = Math.abs(paths.waiting(stop) - playerPathLat(route, stop)) >= 3.4 ? paths.waiting : paths.passing;
      } else lane = paths.passing;
    }
    if (Math.abs(lane(stop) - playerPathLat(route, stop)) < 3.4) return [];
    return [{ encounter, index, consist, stop, lane, length: consist.cars * carLenOf(consist.kind), signalSequence: -1 }];
  }).sort((a, b) => a.encounter.arrival - b.encounter.arrival);

  // 普通車の待避シミュレーションは到着の遅れも扱い、その列車の動きに発車信号を連動させる。
  // この相手だけは、時刻表からもう1本発生させずにシミュレーション側の位置を描く。
  for (const index of new Set(plans.map(p => p.index))) {
    if (!overtakeZone(route, index)) continue;
    const waiting = plans.filter(p => p.index === index && p.encounter.role === 'waiting');
    waitsAt(route, service, index).forEach((passer, seq) => {
      const next = waiting.find(p => p.signalSequence < 0 && p.encounter.svc === passer.id);
      if (next) next.signalSequence = seq;
    });
  }
  return plans;
}

export { encounterMotion } from '../game/timed-waits';

/** 遅延で同じ分岐器に重なった場合は線路を共用する区間の車体を重ねない。 */
export function separatedBodies(head: number, length: number, lane: (s: number) => number,
                                otherHead: number, otherLength: number, otherLane: (s: number) => number) {
  const start = Math.max(head - length, otherHead - otherLength), end = Math.min(head, otherHead);
  if (start > end) return true;
  for (let s = start; s < end; s += 2) if (Math.abs(lane(s) - otherLane(s)) < 3.4) return false;
  return Math.abs(lane(end) - otherLane(end)) >= 3.4;
}
