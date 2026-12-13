import type { TrainKind } from './types';

/** 既定の組成。旧塗装7100系に限り、増結側に新塗装車を使う。 */
export function playerFormationKinds(kind: TrainKind, units: readonly number[]): TrainKind[] {
  return units.map((_, i) => {
    if (kind === 'commuter-7100-restored' && i > 0) return 'commuter-old';
    return kind;
  });
}

export function formationVariants(kind: TrainKind, units: readonly number[]): TrainKind[][] {
  const standard = playerFormationKinds(kind, units);
  if (units.length === 2 && (kind === 'commuter-1000' || kind === 'commuter-9000')) {
    return [standard, [kind, 'commuter-new']];
  }
  return [standard];
}

/** 編成は進行方向の先頭から並べる。車種と両数を必ず組にして反転する。 */
export function orientUnits(units: number[], kinds: TrainKind[] | undefined, nambaFirst: boolean) {
  const nambaCars = units.includes(6) ? 6 : 4;
  if (units.length < 2 || units[nambaFirst ? 0 : units.length - 1] === nambaCars) return;
  if (units[nambaFirst ? units.length - 1 : 0] === nambaCars) {
    units.reverse();
    kinds?.reverse();
  }
}
