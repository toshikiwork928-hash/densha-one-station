import type { Route, ServiceSpec } from '../route/types';
import { realTrainFor, type StationEncounter } from '../route/real-diagram';
import { WAKAYAMA_DEST } from '../route/service';

const readings = new Map<string, string>([['なんば', 'なんば'], ...Object.values(WAKAYAMA_DEST)]);
/** 同じ種別でも相手の行先・愛称が異なる。実ダイヤにある同駅・同種別の出現順で照合する。
 *  判別できないときはゲームが走らせている列車の設定を使用し、車両・運行条件は変更しない。 */
export function localConnectionEncounter(route: Route, index: number, svc: ServiceSpec, seq: number, from: number, end: number): StationEncounter | undefined {
  const local = route.services?.find(s => s.id === 'local');
  const waits = local?.waits?.filter(w => w.station === index) ?? [];
  const nth = waits.slice(0, seq).filter(w => w.passedBy === svc.id).length;
  return realTrainFor(route, 'local', from, end)?.encounters
    ?.filter(e => e.role === 'waiting' && e.station === route.stations[index].name && e.svc === svc.id)
    .sort((a, b) => a.arrival - b.arrival)[nth];
}
export function namedConnection(route: Route, svc: ServiceSpec, encounter: StationEncounter): ServiceSpec {
  const name = ({ Ra: '特急ラピートα', Rb: '特急ラピートβ', E区急: '区間急行', E急行: '急行' } as Record<string, string>)[encounter.code] ?? svc.name;
  const destination = encounter.dest || svc.destination;
  const destinationKana = destination && (readings.get(destination) ?? route.stations.find(s => s.name === destination)?.kana ?? destination);
  return { ...svc, name, destination, destinationKana };
}
export function scheduledConnection(route: Route, index: number, svc: ServiceSpec, seq: number, from: number, end: number): ServiceSpec | undefined {
  const encounter = localConnectionEncounter(route, index, svc, seq, from, end);
  return encounter?.dest ? namedConnection(route, svc, encounter) : undefined;
}

export function connectionService(route: Route, index: number, svc: ServiceSpec, seq: number, from: number, end: number): ServiceSpec {
  return scheduledConnection(route, index, svc, seq, from, end) ?? svc;
}

/** 運転メニューで選べない相手（空港急行など）も、実際の時刻指定車の放送では正しい種別と行先を読む。 */
export function timedConnectionService(route: Route, encounter: StationEncounter): ServiceSpec {
  const template = route.services?.find(s => s.id === encounter.svc);
  const names = { local: '普通', semiExpress: '準急', express: '急行', airport: '空港急行', limited: '特急ラピートβ', southern: '特急サザン' };
  return namedConnection(route, template ?? { id: encounter.svc, name: names[encounter.svc], kind: 'commuter-new',
    cars: 6, units: [6], stops: [], timetable: {} }, encounter);
}
