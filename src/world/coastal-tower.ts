// 泉大津駅前の2棟のタワー用。羽衣は駅前の道路を切らず、station-landmark.ts の敷地予約を使う。
import type { Route } from '../route/types';
import { twinTowerZones } from './izumiotsu-towers';

/** タワー周辺に住宅・道路・街路樹を置かない範囲（s）。向きに依らず中心対称。 */
export function towerZones(route: Route): { side: 1 | -1; from: number; to: number }[] {
  return twinTowerZones(route);
}
