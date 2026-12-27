import { createRng, type Rng } from '../../core/rng';
import type { Route } from '../../route/types';
import { hamaderaFrame } from '../field/placement';
import plan from './namba-appearance.json';

type Layer = 'street' | 'block' | 'window';
type Plan = Record<Layer, number[]>;
const plans: Record<string, Plan & { withoutHamadera?: Plan }> = plan;

/**
 * 街路は距離順に抽選する。なんばの道路が減ると、離れた浜寺の短い道路の
 * 車まで変わるため、対象区間内と外で別々に乱数列を進める。街区・窓も同じ。
 * 両方の順序と抽選結果は tools/namba/appearance.mjs で実データと照合する。
 *
 * 先頭の要素は組立後の件数。以降は「再開する行、読み飛ばす個数」の組。
 * 対象区間では -(個数+1) とし、飛ばす個数が 0 の切り替えにも符号を付ける。
 */
export function appearanceRng(route: Route, layer: Layer, size: number, seed: number): () => Rng {
  const ordinary = createRng(seed);
  const data = plans[route.id];
  const selected = data?.withoutHamadera && !hamaderaFrame.has(route) ? data.withoutHamadera : data;
  const steps = selected?.[layer];
  // 未登録の経路や別仕様の地図に、別の列の読み飛ばしを適用しない。
  if (!steps || steps[0] !== size) return () => ordinary;

  const local = createRng(seed);
  let active = ordinary, row = 0, offset = 1;
  return () => {
    if (row++ === steps[offset]) {
      const value = steps[offset + 1];
      active = value < 0 ? local : ordinary;
      for (let skip = value < 0 ? -value - 1 : value; skip > 0; skip--) active();
      offset += 2;
    }
    return active;
  };
}
