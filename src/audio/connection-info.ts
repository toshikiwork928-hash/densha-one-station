import type { Route, ServiceSpec } from '../route/types';
import { realTrainFor } from '../route/real-diagram';
import { WAKAYAMA_DEST } from '../route/service';

const readings = new Map<string, string>([['なんば', 'なんば'], ...Object.values(WAKAYAMA_DEST)]);
/** 同じ種別でも相手の行先・愛称が異なる。実ダイヤにある同駅・同種別の出現順で照合する。
 *  判別できないときはゲームが走らせている列車の設定を使用し、車両・運行条件は変更しない。 */
export function scheduledConnection(route: Route, index: number, svc: ServiceSpec, seq: number, from: number, end: number): ServiceSpec | undefined {
  const local = route.services?.find(s => s.id === 'local');
  const waits = local?.waits?.filter(w => w.station === index) ?? [];
  const nth = waits.slice(0, seq).filter(w => w.passedBy === svc.id).length;
  const encounter = realTrainFor(route, 'local', from, end)?.encounters
    ?.filter(e => e.role === 'waiting' && e.station === route.stations[index].name && e.svc === svc.id)
    .sort((a, b) => a.arrival - b.arrival)[nth];
  if (!encounter?.dest) return;
  const name = ({ Ra: '特急ラピートα', Rb: '特急ラピートβ', E区急: '区間急行', E急行: '急行' } as Record<string, string>)[encounter.code] ?? svc.name;
  return { ...svc, name, destination: encounter.dest, destinationKana: readings.get(encounter.dest) ?? encounter.dest };
}

export function connectionService(route: Route, index: number, svc: ServiceSpec, seq: number, from: number, end: number): ServiceSpec {
  return scheduledConnection(route, index, svc, seq, from, end) ?? svc;
}
