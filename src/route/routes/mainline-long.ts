// 接続駅で既存区間をつなぎ、両区間の停車駅・待避・走行時間を通し運転に引き継ぐ。
import { waitDwell } from '../../game/overtake';
import { concatRoutes } from '../concat';
import { realWaitsOf } from '../real-diagram';
import type { Route, ServiceSpec, Sign, TimeOfDay } from '../types';
import { izumisano, izumisanoUp } from './izumisano';
import { izumisanoMisaki, izumisanoMisakiUp } from './izumisano-misaki';
import { misakiWakayamako, misakiWakayamakoUp } from './misaki-wakayamako';
import { namba, nambaUp } from './namba';
import { through, throughUp } from './through';

const times: TimeOfDay[] = ['morning', 'noon', 'evening', 'night'];
const signs = (stopS: number): Sign[] => [
  ...[500, 300, 200, 100, 50].map((meters): Sign => ({ kind: 'distance', s: stopS - meters, meters })),
  ...[4, 6, 8].map((cars): Sign => ({ kind: 'stopMarker', s: stopS - (cars === 4 ? 20 : 0), cars })),
];

function joinTimes(a: ServiceSpec['timetable'], b: ServiceSpec['timetable'], join: number, dwell: number) {
  const dep = a[join].arr + dwell;
  const table = { ...a, [join]: { arr: a[join].arr, dep } };
  const offset = dep - (b[0].dep ?? b[0].arr);
  for (const [index, stop] of Object.entries(b)) {
    if (+index > 0) table[join + +index] = {
      arr: offset + stop.arr, ...(stop.dep != null ? { dep: offset + stop.dep } : {}),
    };
  }
  return table;
}

function longCourse(a: Route, b: Route, id: string): Route {
  const join = a.stations.length - 1;
  const pairs = a.services!.map(first => ({ first, second: b.services!.find(v => v.id === first.id)! }));
  const services = pairs.map(({ first, second }): ServiceSpec => {
    // 線路・番線は concatRoutes が両区間の座標を合わせて設定する。
    const { lane, laneLimits, trackNames, platformSides, ...spec } = first;
    return {
      ...spec, useLoop: first.useLoop || second.useLoop, precedingLocalApart: second.precedingLocalApart,
      stops: [...first.stops, ...second.stops.filter(i => i > 0).map(i => i + join)],
      timetable: joinTimes(first.timetable, second.timetable, join, 25),
    };
  });
  const route = concatRoutes(a, b, { id, name: `南海本線 ${a.stations[0].name} → ${b.stations.at(-1)!.name}`, services, signs });
  route.terminalApproach = b.terminalApproach;
  route.fullCourseOnly = true;
  const local = route.services!.find(v => v.id === 'local')!;
  const { first, second } = pairs.find(p => p.first.id === 'local')!;
  local.timetableByTime = {};
  local.waitsByTime = {};
  local.runPassesByTime = {};
  const realWaits = realWaitsOf(id);
  for (const time of times) {
    const aWaits = first.waitsByTime?.[time] ?? [];
    const bWaits = second.waitsByTime?.[time] ?? [];
    // 両区間に接続駅の待避があれば、先に到着する区間の列車順に合わせる。
    const waits = realWaits?.[time]?.map(([name, passedBy]) => {
      const station = route.stations.findIndex(s => s.name === name);
      if (station < 0) throw new Error(`${id}: 待避駅「${name}」がありません`);
      return { station, passedBy };
    }) ?? [...aWaits, ...bWaits.filter(w => w.station !== 0 || !aWaits.some(x => x.station === join))
      .map(w => ({ ...w, station: join + w.station }))];
    local.waitsByTime[time] = waits;
    local.runPassesByTime[time] = [...(first.runPassesByTime?.[time] ?? []),
      ...(second.runPassesByTime?.[time] ?? []).map(p => ({ ...p, from: join + p.from, to: join + p.to }))];
    const passers = waits.filter(w => w.station === join).map(w => route.services!.find(v => v.id === w.passedBy)!);
    const dwell = passers.length ? waitDwell(route, join, passers) : 25;
    local.timetableByTime[time] = joinTimes(first.timetableByTime?.[time] ?? first.timetable,
      second.timetableByTime?.[time] ?? second.timetable, join, dwell);
  }
  return route;
}

export const nambaKishiwada = longCourse(nambaUp, throughUp, 'namba-kishiwada-up');
export const kishiwadaNamba = longCourse(through, namba, 'kishiwada-namba');
// 平日朝の春木始発だけを上り通しコースに追加。岸和田・和泉大宮は運転区間の外。
// 堺以北は急行と同じ急行線・停車駅・進入番線を使い、春木では3番線から本線に合流する。
function harukiSemiExpress(route: Route): ServiceSpec {
  const first = route.stations.findIndex(s => s.name === '春木');
  const join = through.stations.length - 1;
  const local = through.services!.find(v => v.id === 'local')!;
  const express = route.services!.find(v => v.id === 'express')!;
  const onward = namba.services!.find(v => v.id === 'express')!;
  const bay = route.extraTracks!.find(t => t.id === 'haruki-3')!;
  return {
    ...express, id: 'semiExpress', name: '準急', useLoop: true,
    kind: 'commuter-new', units: [4, 2], cars: 6, formationOptions: [[4, 2], [4]],
    stops: [...local.stops.filter(i => i >= first), ...express.stops.filter(i => i > join)],
    timetable: joinTimes(local.timetable, onward.timetable, join, 25),
    lane: [...bay.lat, ...(express.lane ?? []).filter(([s]) => s > bay.to)],
    laneLimits: [{ from: bay.from, to: bay.to, kmh: 45, label: '分岐器制限' }, ...(express.laneLimits ?? [])],
    trackNames: { ...express.trackNames, [first]: '3番線' },
    platformSides: { ...express.platformSides, [first]: 'R' },
    destination: 'なんば', destinationKana: 'なんば',
  };
}
kishiwadaNamba.services!.push(harukiSemiExpress(kishiwadaNamba));

export const sakaiIzumisano = longCourse(throughUp, izumisano, 'sakai-izumisano-up');
export const izumisanoSakai = longCourse(izumisanoUp, through, 'izumisano-sakai');

function southCourse(up: boolean): Route {
  // 内陸の孝子越えでは海の向きを省略している。通しでは泉佐野側と同じ大阪湾の向きを使う。
  const north = up ? izumisanoMisakiUp : izumisanoMisaki;
  const south = { ...(up ? misakiWakayamakoUp : misakiWakayamako), seaSide: north.seaSide };
  south.structures = south.structures?.map(st => st.kind === 'bridge' ? { ...st, bridgeStyle: south.bridgeStyle } : st);
  const route = longCourse(up ? south : north, up ? north : south, up ? 'izumisano-wakayamako-up' : 'izumisano-wakayamako');
  const city = route.stations.findIndex(st => st.name === '和歌山市');
  const from = up ? city : 0, to = up ? route.stations.length - 1 : city;
  route.partialGoals = [
    { from, to, services: ['local'], asAll: true },
    { from, to, services: ['express', 'southern'] },
  ];
  route.destinationApproach = up ? undefined : south.destinationApproach;
  route.bridgeStyle = north.bridgeStyle;
  route.coastalScenery = south.coastalScenery;
  route.counterSameTrack = north.counterSameTrack;
  route.wakayamaDest = north.wakayamaDest;
  route.precedingHeadway = south.precedingHeadway;
  for (const v of route.services!) {
    const dest = south.services!.find(s => s.id === v.id)!;
    v.destination = dest.destination;
    v.destinationKana = dest.destinationKana;
    v.destinationByEnd = dest.destinationByEnd;
  }
  return route;
}

export const izumisanoWakayamako = southCourse(false);
export const izumisanoWakayamakoUp = southCourse(true);

export const nambaIzumisano = longCourse(nambaUp, sakaiIzumisano, 'namba-izumisano');
export const izumisanoNamba = longCourse(izumisanoSakai, namba, 'izumisano-namba');
