import { platformBoardingTrains } from './scenery-pilot-boarding';
import { hamaderaPlatformSide } from '../route/hamadera-layout';
import { DOOR_TRAVEL, dwellingDoors } from '../core/door-motion';
import { front7169ForRoute } from '../route/vehicle-direction';
// 対向列車は列車番号と実際の発車時刻を持つ。到着時刻・閉そくはゲーム用の推定。
// 描画距離と運行を分離し、プレイヤーの位置・種別に発車や本数を依存させない。
import * as THREE from 'three';
import { ROUTES } from '../route';
import DATA from '../data/oncoming-timetable.json';
import { realDayOf } from '../route/real-diagram';
import type { GameContext } from '../core/context';
import type { LatProfile, OncomingSpec, Route, ServiceId, TimeOfDay } from '../route/types';
import { customPlatformSide, islandOffset, loopShape, loopZone, playerPathLat, profileLat, serviceOf, carLenOf, centeredHead, type LoopZone } from '../route/service';
import { createTrainSet, defaultUnits, type TrainCar } from './train-models';
import type { TrafficLivery } from './traffic-livery';
import { TERMINAL_CHECKPOINTS } from '../game/terminal-ats';
import { placeCar } from './emu';
import { coastalThirdTracks } from './coastal-stations';
import { fleet7100Slot, usesFleet7100 } from '../route/fleet7100';
import { fleet8000, hashSeed, scheduledConsist } from '../route/oncoming-stops';
import { airportJrView } from './airport-jr-view';

export interface TimedPoint { s: number; depart: number; stop: boolean; station: number | null }
export interface TimedTrain { id: string; code: string; dest?: string; points: TimedPoint[] }
interface Point extends TimedPoint { arrive: number }
interface Segment { a: Point; b: Point; speed: number; accelerate: number; brake: number }
export interface Motion { head: number; v: number; station: number | null; stopped: boolean }
export const COUNTER_BLOCK_GAP = 300;
const ACCEL = .8, DECEL = .9, DWELL = 25, MIN_DWELL = 10;
const tables = { ...DATA.routes } as unknown as Record<string, Record<TimeOfDay, TimedTrain[]>>;
// 空港線通しの対向ダイヤには本線列車も含まれる。共用区間だけを同じ駅・発車時計で投影する。
for (const [id, sourceId] of [['namba-izumisano', 'airport-namba'], ['izumisano-namba', 'airport-namba-up']]) {
  const source = ROUTES[sourceId], route = ROUTES[id];
  const indices = source.stations.map(s => route.stations.findIndex(t => t.name === s.name));
  const days = {} as Record<TimeOfDay, TimedTrain[]>;
  for (const time of ['morning', 'noon', 'evening', 'night'] as const) {
    days[time] = tables[sourceId][time].map(t => ({ ...t, points: t.points.flatMap(p => {
      if (p.station == null) return [];
      const station = indices[p.station];
      if (station < 0) return [];
      const offset = route.stations[station].platform.from - source.stations[p.station].platform.from;
      return [{ ...p, station, s: p.s + offset }];
    }) })).filter(t => t.points.length >= 2);
  }
  tables[id] = days;
}
export const counterTimetable = (id: string, tod: TimeOfDay): TimedTrain[] | undefined => tables[id]?.[tod];
const maximumSpeed = (code: string) => (code === 'L' ? 80 : code === 'S' || code.startsWith('R') ? 105 : 95) / 3.6;
const keyOf = (a: TimedPoint, b: TimedPoint, code: string) => `${code}|${a.s}|${b.s}|${a.stop}|${b.stop}`;
function minimumRun(distance: number, speed: number, a: boolean, b: boolean) {
  const coefficient = (a ? 1 / ACCEL : 0) + (b ? 1 / DECEL : 0);
  const peak = coefficient ? Math.min(speed, Math.sqrt(2 * distance / coefficient)) : speed;
  return distance / peak + coefficient * peak / 2;
}

/** 同区間・同種別の短い所要時間から通常走行を推定。余分な時間は到着後の待避に割り当てる。 */
export function makeCounterPlans(route: Route, tod: TimeOfDay, skipSharedOrigin = false) {
  const samples = new Map<string, number>();
  for (const list of Object.values(tables[route.id] ?? {})) for (const tr of list) for (let i = 1; i < tr.points.length; i++) {
    const a = tr.points[i - 1], b = tr.points[i], duration = b.depart - a.depart;
    if (duration > 0) {
      const key = keyOf(a, b, tr.code);
      samples.set(key, Math.min(samples.get(key) ?? Infinity, duration));
    }
  }
  return (counterTimetable(route.id, tod) ?? []).map(tr => {
    // 4302は自列車と同じ着発分を使う。本数の少ない準急は他便の標準時分で補えない。
    const semi = tr.id === '4302' ? realDayOf({ id: 'kishiwada-namba' }, tod)?.trains.find(t => t.no === tr.id) : undefined;
    const spec = scheduledConsist(tr.code, hashSeed(tr.id), false);
    const length = spec.cars * carLenOf(spec.kind);
    // 自列車の到着番線と発車番線が同じときは、通しコース同様、対向列車を新今宮から運行する。
    const source = skipSharedOrigin && tr.points[0].station === route.stations.length - 1 ? tr.points.slice(1) : tr.points;
    const points: Point[] = source.map(p => {
      const sta = p.station == null ? undefined : route.stations[p.station];
      // 対向列車の最後尾は先頭より s が大きい。泉佐野では空港線から来る列車もホーム内に収める。
      const center = p.stop && sta && (spec.cars === 4 || sta.name === '泉佐野');
      const s = center ? centeredHead(sta.platform, -length) + (sta.platformOpp ?? 0) : p.s + (p.stop ? sta?.platformOpp ?? 0 : 0);
      if (semi && sta && p.stop) {
        // 進行方向が逆なのでホームの小さいs側が先頭。3番線の車止めの10m手前に最後尾を置く。
        if (sta.name === semi.from) {
          const bumper = route.extraTracks?.find(x => x.id === 'haruki-3')?.bumpers?.[0];
          if (bumper != null) return { ...p, s: bumper - length - 10, arrive: semi.start - DWELL, depart: semi.start };
        }
        const arr = semi.arrAt?.[sta.name], dep = semi.dep[sta.name];
        if (arr != null && dep != null) return { ...p, s, arrive: semi.start + arr, depart: semi.start + dep };
      }
      return { ...p, s, arrive: p.depart - (p.stop ? DWELL : 0) };
    });
    const segments: Segment[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], distance = a.s - b.s;
      const minimal = minimumRun(distance, maximumSpeed(tr.code), a.stop, b.stop);
      // 分単位の原時刻が加減速・戸扱いに不足する場合は、早発せず後ろへずらす。
      b.depart = Math.max(b.depart, a.depart + minimal + (b.stop ? MIN_DWELL : 0));
      const normal = semi && b.station != null && semi.arrAt?.[route.stations[b.station].name] != null
        ? b.arrive - a.depart
        : (samples.get(keyOf(source[i - 1], source[i], tr.code)) ?? b.depart - a.depart) - (b.stop ? DWELL : 0);
      const duration = Math.min(b.depart - a.depart - (b.stop ? MIN_DWELL : 0), Math.max(minimal, normal));
      b.arrive = b.stop ? a.depart + duration : b.depart;
      const travel = b.arrive - a.depart;
      const coefficient = (a.stop ? 1 / ACCEL : 0) + (b.stop ? 1 / DECEL : 0);
      const speed = coefficient ? 2 * distance / (travel + Math.sqrt(Math.max(0, travel * travel - 2 * coefficient * distance))) : distance / travel;
      segments.push({ a, b, speed, accelerate: a.stop ? speed / ACCEL : 0, brake: b.stop ? speed / DECEL : 0 });
    }
    const at = (clock: number): Motion | null => {
      if (clock < points[0].arrive || clock > points.at(-1)!.depart) return null;
      for (const p of points) if (p.stop && clock >= p.arrive && clock <= p.depart) return { head: p.s, v: 0, station: p.station, stopped: true };
      for (const g of segments) if (clock >= g.a.depart && clock <= g.b.arrive) {
        const elapsed = clock - g.a.depart, duration = g.b.arrive - g.a.depart;
        let distance: number, v: number;
        if (elapsed < g.accelerate) { v = ACCEL * elapsed; distance = .5 * ACCEL * elapsed * elapsed; }
        else if (duration - elapsed < g.brake) {
          const remaining = duration - elapsed; v = DECEL * remaining;
          distance = g.a.s - g.b.s - .5 * DECEL * remaining * remaining;
        } else { v = g.speed; distance = g.speed * (elapsed - g.accelerate / 2); }
        return { head: g.a.s - distance, v, station: null, stopped: false };
      }
      return null;
    };
    // 安全上待った位置に対応する時刻。停車位置では到着時刻を使い、戸扱いを省略しない。
    const clockAt = (head: number) => {
      let lo = points[0].arrive, hi = points.at(-1)!.depart;
      for (let i = 0; i < 36; i++) { const mid = (lo + hi) / 2; const m = at(mid); if (m && m.head > head) lo = mid; else hi = mid; }
      return hi;
    };
    return { ...tr, points, at, clockAt };
  });
}

interface Path { zone?: LoopZone; profile?: LatProfile; station: number }
interface Consist extends Partial<OncomingSpec> { cars: number; kind: NonNullable<OncomingSpec['kind']> }
export interface CounterTrain {
  id: string; code: string; head: number; v: number; length: number; delay: number;
  active: boolean; finished: boolean; stopped: boolean; station: number | null;
  arrivedClock?: number;
  spec: Consist; lat: number; paths: Path[]; plan: ReturnType<typeof makeCounterPlans>[number];
}

/** 終端の速度照査の速度 [km/h]（停止位置までの距離 d。game/terminal-ats.ts の TERMINAL_CHECKPOINTS と同じ点を直線でつなぐ） */
function terminalPattern(d: number): number {
  for (let i = 0; i + 1 < TERMINAL_CHECKPOINTS.length; i++) {
    const [far, fast] = TERMINAL_CHECKPOINTS[i], [near, slow] = TERMINAL_CHECKPOINTS[i + 1];
    if (d >= near) return d >= far ? fast : slow + (fast - slow) * (d - near) / (far - near);
  }
  return 10;
}

/** 描画を持たない共通運行。全編成を運行し、近い編成だけ描画側へ渡す。 */
/** 後続（head の大きい方）が先行の最後尾の位置で同じ線を通り、いまも同じ線にいるか（conflict と verify-oncoming で共通） */
export function sameLaneAhead(laneAt: (o: CounterTrain, s: number) => number, a: CounterTrain, b: CounterTrain): boolean {
  const rear = a.head > b.head ? a : b, front = rear === a ? b : a, tail = front.head + front.length;
  const here = laneAt(rear, rear.head), there = laneAt(rear, tail);
  // 自分の線がまっすぐ続く（横位置の差 0.5m 未満）。待避線の分岐の途中（横位置が振れ始めた所）は含めない
  return Math.abs(there - laneAt(front, tail)) < 3.4 && (Math.abs(here - there) < .5 || Math.abs(here - laneAt(front, rear.head)) < 3.4);
}

// A turnout alone does not determine the side. Hamadera uses the actual
// platform face and reverses route coordinates for an opposing consist.
export function counterTimetableDoorSide(route: Route, sta: Route['stations'][number] | null, lat: number, usesLoop: boolean): 'L' | 'R' | null {
  if (sta?.layout === 'hamadera') return hamaderaPlatformSide(route, sta, lat, -1);
  const custom = sta?.layout === 'custom' ? customPlatformSide(sta, lat) : null;
  return custom ? (custom === 'L' ? 'R' : 'L') : usesLoop || sta?.island ? 'R' : 'L';
}

export function createCounterTraffic(route: Route, tod: TimeOfDay, consist: (code: string, ordinal: number, playerTowardNamba: boolean) => Consist, player?: ServiceId) {
  const playerTowardNamba = route.lineId === 'airport' ? route.stations[0].name === '関西空港' : serviceOf(route, 'local')?.destination === 'なんば';
  const main = route.oncoming.find(o => !o.stop && !o.follow && o.lat !== route.oncomingLocal?.lat)?.lat ?? 4;
  const terminal = route.stations.at(-1)!;
  const berth = (terminal.platform.from + terminal.platform.to) / 2;
  const sharedBerth = !!player && terminal.name === 'なんば'
    && Math.abs(playerPathLat(route, berth) - main - islandOffset(route, main, berth)) < 3.5;
  const plans = makeCounterPlans(route, tod, sharedBerth);
  const isShiokaze = route.id === 'shiokaze';
  const trains: CounterTrain[] = plans.map(plan => {
    // 同じ列車番号には、選んだ区間や時間帯によらず同じ編成を割り当てる。
    const spec = consist(plan.code, hashSeed(plan.id), playerTowardNamba);
    if (plan.dest) spec.dest = plan.dest;
    const local = plan.code === 'L', lat = local && route.oncomingLocal ? route.oncomingLocal.lat : main;
    const paths: Path[] = [];
    for (const p of plan.points) {
      if (!p.stop || p.station == null) continue;
      const sta = route.stations[p.station];
      const semiWait = plan.id === '4302' && ['泉大津', '高石', '浜寺公園'].includes(sta.name);
      if ((local || semiWait) && sta.layout === 'hamadera') {
        const zone = coastalThirdTracks(route, sta).find(line => line.main === main)?.counterZone;
        if (zone) { paths.push({ zone, station: p.station }); continue; }
      }
      let extra: string | undefined;
      if (plan.id === '4302' && sta.name === '春木') extra = 'haruki-3';
      if (local && sta.name === '堺') extra = playerTowardNamba ? 'sakai-1' : 'sakai-3';
      if (sta.name === '泉佐野') {
        // 空港発の通しコースでは外側線が基準線。本線に残る列車だけ内側の追加線を通る。
        if (route.lineId === 'airport') {
          const usesAirportLine = plan.points.some(q => q.station != null && route.stations[q.station].name === 'りんくうタウン');
          if (!usesAirportLine) {
            const inner = route.extraTracks?.find(x => x.id === (playerTowardNamba ? 'izumisano-t1' : 'main-up'));
            if (inner) {
              const profile: LatProfile = [[inner.from, profileLat(inner.lat, inner.from)],
                ...inner.lat.filter(([s]) => s > inner.from && s < inner.to), [inner.to, profileLat(inner.lat, inner.to)]];
              paths.push({ profile, station: p.station });
            }
          }
          continue;
        }
        if (plan.code === 'A') extra = playerTowardNamba ? 'izumisano-t1' : 'izumisano-t4';
        else if (local && playerTowardNamba) extra = 'izumisano-t1';
      }
      const own = route.counterLanes?.find(c => c.station === p.station && plan.code.startsWith(c.code) && c.player !== player);
      if (own) { paths.push({ profile: own.profile, station: p.station }); continue; }
      const profile = extra ? route.extraTracks?.find(x => x.id === extra)?.lat : undefined;
      if (profile) { paths.push({ profile, station: p.station }); continue; }
      const usesLoop = isShiokaze
        ? sta.layout === 'hamadera' || plans.some(other => {
          if (other.code === 'L' || p.s >= other.points[0].s || p.s <= other.points.at(-1)!.s) return false;
          const pass = other.points.find(point => point.station === p.station)?.depart ?? other.clockAt(p.s);
          return pass > p.arrive && pass < p.depart;
        })
        : sta.name !== '尾崎' || p.depart - p.arrive > DWELL + 1;
      if ((semiWait || (local && usesLoop)) && sta.loop && sta.layout !== 'custom' && !route.oncomingLocal?.stations.includes(p.station)) {
        const scene = route.oncoming.find(o => o.stop?.station === p.station && o.stop.loop);
        const zone = scene?.stop?.zone ?? loopZone(sta);
        if (zone) paths.push({ zone, station: p.station });
      }
    }
    const length = (spec.units ?? [spec.cars]).reduce((sum, n, i) => {
      const kind = spec.unitKinds?.[i] ?? spec.kind;
      return sum + n * (['commuter-2300', 'commuter-2000', 'limited-30000'].includes(kind) ? 18.8 : 20.8);
    }, 0);
    return { id: plan.id, code: plan.code, head: Infinity, v: 0, length, delay: 0, active: false, finished: false, stopped: false, station: null, spec, lat, paths, plan };
  });
  // 対向列車は s の小さい方へ走る。緩行線が急行線に合流する箇所では、
  // 先着列車の最後尾が合流点から1閉そく離れるまで、別線からの後続を分岐器手前で待たせる。
  const mainProfile = route.trackProfiles?.[String(main)];
  const localProfile = route.oncomingLocal && route.trackProfiles?.[String(route.oncomingLocal.lat)];
  const merges: { exit: number; hold: number }[] = [];
  if (mainProfile && localProfile) {
    const knots = [...new Set([...mainProfile, ...localProfile].map(([s]) => s))].sort((a, b) => a - b);
    const stationPaths = trains.flatMap(train => train.paths.flatMap(path => path.profile ? [path.profile] : []));
    const apart = (s: number) => Math.abs(profileLat(mainProfile, s) - profileLat(localProfile, s)) >= 3.4;
    for (let i = 1; i < knots.length; i++) {
      const exit = knots[i - 1], start = knots[i];
      // 駅構内の分岐器は番線別の進路で保護する。同じ分岐器を二重に抑止しない。
      if (stationPaths.some(p => p[0][0] <= exit && p.at(-1)![0] >= start)) continue;
      if (apart(start) && !apart(exit)) merges.push({ exit, hold: start + COUNTER_BLOCK_GAP });
    }
  }
  // 待避中は同一の刻みで列車の組ごとに同じ先頭・最後尾の線路位置を調べる。
  // 車体位置や閉そく判定は毎回計算し、共通する線路形状だけを1刻み内で再利用する。
  const offsets = new Map<number, Map<number, number>>();
  const offset = (base: number, s: number) => {
    let lane = offsets.get(base);
    if (!lane) offsets.set(base, lane = new Map());
    const known = lane.get(s);
    if (known != null) return known;
    const value = islandOffset(route, base, s);
    lane.set(s, value);
    return value;
  };
  const laneAt = (o: CounterTrain, s: number) => {
    for (const path of o.paths) {
      if (path.profile && path.station === route.stations.length - 1 && route.stations[path.station].name === '堺' && s > path.profile.at(-1)![0]) {
        // 始終端用の普通の進路は3番線を区間外へ延長している。入線列車は実際の入口分岐器から入る。
        return main + offset(main, s);
      }
      if (path.profile && s >= path.profile[0][0] && s <= path.profile.at(-1)![0]) return profileLat(path.profile, s);
      // コースの始発駅の番線（泉佐野の T1 など）を区間外へ出ていく列車は、その線のまま（区間の端で本線の位置へ飛ばない）
      if (path.profile && path.station === 0 && s < path.profile[0][0]) return profileLat(path.profile, path.profile[0][0]);
      if (path.zone && s >= path.zone.inFrom && s <= path.zone.outTo) return o.lat + offset(o.lat, s) - path.zone.lat * loopShape(path.zone, s);
    }
    return o.lat + offset(o.lat, s);
  };
  /** 本線を走る列車どうし（待避線・番線の経路が無く、横位置の基準が同じ）。route.counterSameTrack のコースだけ */
  const sameTrack = (a: CounterTrain, b: CounterTrain) => !!route.counterSameTrack && a.lat === b.lat && a.paths.length === 0 && b.paths.length === 0;
  const conflict = (a: CounterTrain, b: CounterTrain) => {
    if (sameTrack(a, b)) return true;
    const from = Math.max(a.head, b.head), to = Math.min(a.head + a.length, b.head + b.length);
    if (from <= to) {
      for (let s = from; s <= to; s += 4) if (Math.abs(laneAt(a, s) - laneAt(b, s)) < 3.4) return true;
      return Math.abs(laneAt(a, to) - laneAt(b, to)) < 3.4;
    }
    // 別線の列車の「将来通る分岐器」を現在の車体重なりと混同しない。
    // 後続が先行の最後尾の位置で先行と同じ線を通り、いまも同じ線にいる（自分の線が先行の最後尾まで同じ横位置で続くか、先行の線の延長にいる）なら同じ線。
    // 待避線・別の番線に止まっている後続が、この先で通る分岐器にいる先行と同じ線とは見ない（2026-11-05）。
    // 以前は後続の先頭と先行の最後尾という離れた2点の横位置を比べていた。駅の中で線路が横へ振れる所（岸和田の島式ホーム）では、
    // 手前で別の線へ分かれる後続を同じ線と見て、間隔を詰めてから気づいていた
    return sameLaneAhead(laneAt, a, b);
  };
  // 停車駅ごとの分岐器・ホームの両端はその運行中には変わらない。
  const stopBounds = new Map(trains.map(o => [o, o.plan.points.flatMap(p => {
    if (!p.stop || p.station == null) return [];
    const sta = route.stations[p.station], path = o.paths.find(x => x.station === p.station);
    const lo = path?.zone?.inFrom ?? path?.profile?.[0][0] ?? sta.platform.from;
    const hi = path?.zone?.outTo ?? path?.profile?.at(-1)?.[0] ?? sta.platform.to;
    return [{ s: p.s, lo, hi }];
  })]));
  // ホーム中心・分岐端・停車位置の横位置は編成ごとに固定。先頭・最後尾など移動する
  // 座標はここへ入れず、毎刻みの laneAt を使う。
  const fixedLanes = new Map(trains.map(o => [o, new Map<number, number>()]));
  function fixedLane(train: CounterTrain, s: number) {
    const table = fixedLanes.get(train)!;
    const known = table.get(s);
    if (known != null) return known;
    const value = laneAt(train, s);
    table.set(s, value);
    return value;
  }
  // 保持位置は全条件の最大値。既にそれ以上の保持位置が必要なときだけ、横位置の照合を省ける。
  const floorOf = (o: CounterTrain) => {
    let floor = -Infinity;
    for (const q of trains) if (q !== o && q.active) {
      if (q.lat !== o.lat && q.head <= o.head) for (const m of merges) {
        if (q.head < m.hold && q.head + q.length + COUNTER_BLOCK_GAP > m.exit && o.head >= m.exit) {
          floor = Math.max(floor, m.hold);
        }
      }
      if (q.head <= o.head) {
        const block = q.head + q.length + COUNTER_BLOCK_GAP;
        if (floor < block && ((isShiokaze && o.code === 'L' && q.code === 'L') || conflict(o, q))) floor = block;
        for (const { platform } of route.stations) {
          if (floor >= platform.to + 180 || q.head > platform.to || q.head + q.length < platform.from) continue;
          const center = (platform.from + platform.to) / 2;
          if (Math.abs(fixedLane(o, center) - fixedLane(q, center)) < 3.4) floor = platform.to + 180;
        }
      }
      // 合流を始めた待避線列車には先に分岐器を抜けさせ、本線の後続を入口に保持する。
      if (o.head > q.head) for (const path of q.paths) {
        const merge = path.zone?.inFrom ?? path.profile?.[0][0];
        const hold = path.zone ? path.zone.inTo + 20 : path.profile ? path.profile[1][0] + 20 : undefined;
        // ホームに収まっている普通は本線を空けている。停止余裕の20mを分岐器の始点に含めない。
        if (merge != null && hold != null && q.head < hold - 20 && q.head + q.length > merge && floor < hold + q.length + COUNTER_BLOCK_GAP &&
            Math.abs(fixedLane(o, merge) - fixedLane(q, merge)) < 3.4 && Math.abs(fixedLane(o, hold) - fixedLane(q, hold)) >= 3.4) {
          floor = Math.max(floor, hold + q.length + COUNTER_BLOCK_GAP);
        }
      }
      for (const { s, lo, hi } of stopBounds.get(o)!) {
        if (floor < hi + COUNTER_BLOCK_GAP && o.head > hi && q.head <= hi && q.head + q.length >= lo &&
            Math.abs(fixedLane(o, s + o.length / 2) - fixedLane(q, s + q.length / 2)) < 3.4) {
          floor = Math.max(floor, hi + COUNTER_BLOCK_GAP);
        }
      }
      // 待避線から本線へ合流する前に、前後双方の本線列車が分岐器を空けるまで待つ。
      for (const path of o.paths) {
        const merge = path.zone?.inFrom ?? path.profile?.[0][0];
        const hold = path.zone ? path.zone.inTo + 20 : path.profile ? path.profile[1][0] + 20 : undefined;
        if (merge == null || hold == null || floor >= hold || o.head < merge || o.head > hold + 100) continue;
        if (q.head < merge + o.length + COUNTER_BLOCK_GAP && q.head + q.length > merge - COUNTER_BLOCK_GAP &&
            Math.abs(fixedLane(q, merge) - fixedLane(o, merge)) < 3.4 && Math.abs(fixedLane(q, hold) - fixedLane(o, hold)) >= 3.4) {
          floor = Math.max(floor, hold);
        }
      }
    }
    return floor;
  };
  // なんばの渡り線では5番線へ入るサザンと6番線からの発車列車が平面交差する。
  // 自列車が新今宮へ近づいたら進路を確保し、最後尾が交差箇所を抜けるまで発車を待つ。
  const junctions = new Map<CounterTrain, { first: number; last: number }>();
  if (player && terminal.name === 'なんば') {
    for (const train of trains) {
      const origin = train.plan.points[0];
      if (origin.station !== route.stations.length - 1) continue;
      const overlaps = (s: number) => Math.abs(playerPathLat(route, s) - laneAt(train, s)) < 3.5;
      let first = Infinity, last = -Infinity;
      for (let s = terminal.platform.from - 900; s <= terminal.platform.to; s++) {
        if (overlaps(s)) { first = Math.min(s, first); last = s; }
      }
      if (Number.isFinite(first)) junctions.set(train, { first, last });
    }
  }
  let lastClock: number | undefined;
  const update = (clock: number, playerHead?: number) => {
    if (clock === lastClock) return;
    if (lastClock != null && clock < lastClock) {
      for (const o of trains) Object.assign(o, { head: Infinity, v: 0, delay: 0, active: false, finished: false, stopped: false, station: null, arrivedClock: undefined });
      lastClock = undefined;
    }
    if (lastClock != null && clock - lastClock > .101) {
      while (clock - lastClock > .101) update(lastClock + .1, playerHead);
    }
    const initial = lastClock == null || clock < lastClock;
    const dt = initial ? 0 : Math.max(0, clock - lastClock!); lastClock = clock;
    // 先行から更新する。初期配置でも停車ホームに後続を重ねない。
    const position = (o: CounterTrain) => isShiokaze && o.active ? o.head : o.plan.at(clock - o.delay)?.head ?? Infinity;
    for (const lane of offsets.values()) lane.clear();
    const ordered = trains.filter(o => !o.finished).map(o => ({ o, s: position(o) })).sort((a, b) => a.s - b.s);
    for (const { o } of ordered) {
      const junction = junctions.get(o), origin = o.plan.points[0];
      if (junction && playerHead != null && playerHead >= junction.first - 2400 && playerHead - route.trainLength <= junction.last + 8) {
        // 別番線の発車待ちは維持し、既に発車した列車はそのまま進める。
        const waiting = !o.active || o.head >= origin.s - .01;
        if (waiting && (o.active || (o.plan.at(clock - o.delay)?.head ?? -Infinity) + o.length >= junction.first)) {
          o.delay = Math.max(o.delay, clock - origin.depart);
        }
      }
      let m = o.plan.at(clock - o.delay);
      if (!m) {
        if (clock - o.delay > o.plan.points.at(-1)!.depart) { o.finished = true; o.active = false; }
        continue;
      }
      const started = !o.active;
      if (started) { o.active = true; o.head = m.head; o.v = m.v; }
      const floor = floorOf(o);
      const oldHead = o.head;
      let head = Math.max(m.head, floor);
      if (started) {
        const rear = trains.some(q => q !== o && q.active && q.head >= o.head && q.head < o.head + o.length + COUNTER_BLOCK_GAP && conflict(o, q));
        if (floor > m.head + .01 || rear) {
          // コース途中の駅や支線から入る列車は所定の位置が空くまで入場を待つ。
          // 閉そくの手前へ移して出すと、泉佐野で空港線から来た列車が和歌山方面の駅間に現れる。
          o.active = false; o.head = Infinity; o.v = 0;
          o.delay += dt;
          continue;
        }
      }
      if (!started && dt > 0) {
        // 前方がふさがっている間は手前から速度を落とし、閉そく境界ぎりぎりで停止・再加速を繰り返さない。
        const gap = Math.max(0, o.head - floor);
        const cap = Math.min(Math.sqrt(2 * DECEL * gap), gap / 35);
        let speed = Math.min(maximumSpeed(o.code), o.v + ACCEL * dt, cap);
        for (const path of o.paths) if (path.zone && o.head + o.length > path.zone.inFrom && o.head < path.zone.outTo + 150) speed = Math.min(speed, path.zone.limit / 3.6);
        // 頭端駅（なんば）へ着く列車: 自列車と同じ終端の速度照査（1000m 手前 65km/h → 停止位置 10km/h）と、800m 手前からの構内制限 45km/h
        for (const p of o.plan.points) {
          if (!p.stop || p.station == null || !route.stations[p.station].headEnd) continue;
          const d = o.head - p.s;
          if (d > 0 && d < 1000) speed = Math.min(speed, terminalPattern(d) / 3.6, d < 800 ? 45 / 3.6 : Infinity);
        }
        head = Math.max(head, oldHead - speed * dt);
        head = Math.min(oldHead, head);
      }
      // 停車位置に着いている編成の遅延は、駅間の安全保持位置として再計算しない。
      // clockAt(stop) は発車時刻を返すため、ここで毎 tick 遅延を現在時刻まで戻すと、
      // 実効時計が発車時刻に固定され、駅を出られなくなる。
      if (head > m.head + .01 && !(m.stopped && Math.abs(head - m.head) < .01)) {
        o.delay = Math.max(o.delay, clock - o.plan.clockAt(head));
        m = o.plan.at(clock - o.delay) ?? m;
      }
      o.head = head;
      o.v = started || dt === 0 ? (head > m.head + .01 ? 0 : m.v) : Math.max(0, (oldHead - head) / dt);
      o.stopped = m.stopped && Math.abs(head - m.head) < .1 && o.v < .1;
      o.station = o.stopped ? m.station : null;
      if (o.stopped) {
        const point = o.plan.points.find(p => p.stop && Math.abs(p.s - head) < .1);
        o.arrivedClock ??= initial ? Math.min(clock, point?.arrive ?? clock) : clock;
        // 到着が遅れた場合、すでに過ぎた待避時間をもう一度丸ごと待たない。
        if (point && clock >= point.depart && clock - o.arrivedClock >= MIN_DWELL) o.delay = Math.min(o.delay, Math.max(0, clock - point.depart));
      } else o.arrivedClock = undefined;
    }
  };
  return { trains, update, laneAt, conflict, floorOf, sameTrack };
}

/** 車両モデルは種別・編成ごとに再利用し、描画範囲外でも運行時計を進める。 */
export function createTimetableOncoming(ctx: GameContext, trafficLivery: TrafficLivery, consist: (code: string, ordinal: number, playerTowardNamba: boolean) => Consist) {
  interface View { group: THREE.Group; cars: TrainCar[]; key: string; train?: CounterTrain }
  const pool: View[] = [];
  const jr = airportJrView(ctx);
  let traffic: ReturnType<typeof createCounterTraffic> | undefined;
  const reset = () => { traffic = undefined; jr?.reset(); for (const v of pool) { v.group.visible = false; v.train = undefined; for (const c of v.cars) c.setDoors(false); } };
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  const update = (skipping: boolean) => {
    if (!counterTimetable(ctx.route.id, ctx.envState.timeOfDay) || ctx.route.singleTrack) return false;
    traffic ??= createCounterTraffic(ctx.route, ctx.envState.timeOfDay, consist, ctx.state.sel.service);
    traffic.update(ctx.route.startClock + ctx.state.t, ctx.state.train.s);
    const ps = ctx.state.train.s;
    const visible = new Set(traffic.trains.filter(o => o.active && o.head <= ctx.route.extent.to && o.head + o.length >= ctx.route.extent.from && o.head > ps - 500 - ctx.route.trainLength && o.head < ps + 2400));
    for (const view of pool) if (view.train && !visible.has(view.train)) { view.group.visible = false; view.train = undefined; }
    let proximity = jr?.update(traffic) ?? 0;
    for (const o of visible) {
      let view = pool.find(v => v.train === o);
      if (!view) {
        const units = o.spec.units ?? defaultUnits(o.spec.kind, o.spec.cars);
        const { kind, unitKinds } = trafficLivery(o.spec.kind, units, o.spec.unitKinds, `counter:${o.id}`);
        const set8000 = fleet8000(unitKinds, o.id);
        const slot7100 = usesFleet7100(unitKinds ?? [kind]) ? fleet7100Slot(o.id) : undefined;
        const key = JSON.stringify([kind, units, unitKinds, o.spec.label, o.spec.dest, set8000, slot7100]);
        view = pool.find(v => !v.train && v.key === key);
        if (!view) {
          const group = new THREE.Group(); ctx.scene.add(group);
          const cars = createTrainSet(kind, o.spec.cars, ctx.renderer, { nambaFirst: !front7169ForRoute(ctx.route.id), units, unitKinds, label: o.spec.label, dest: o.spec.dest, set8000, identity7100: o.id });
          for (const c of cars) group.add(c.object);
          view = { group, cars, key }; pool.push(view);
        }
        view.train = o; view.group.visible = true;
      }
      // 編成の割当と踏切は全列車で進める。乗客が敷居を参照する停車列車は
      // スキップ中も全開の間だけ配置し、移動先で乗降をやり直さない。
      if (skipping && (!o.stopped || o.v !== 0)) continue;
      let s0 = o.head;
      const sta = o.station == null ? null : ctx.route.stations[o.station];
      const lat = traffic.laneAt(o, o.head + o.length / 2);
      const side = counterTimetableDoorSide(ctx.route, sta, lat, o.paths.some(p => p.station === o.station && p.zone));
      const clock = ctx.route.startClock + ctx.state.t;
      const point = o.stopped ? o.plan.points.find(p => p.stop && Math.abs(p.s - o.head) < .1) : undefined;
      const openness = point ? dwellingDoors(clock - (o.arrivedClock ?? clock), point.depart + o.delay - clock) : 0;
      if (skipping && (!side || openness !== 1)) continue;
      for (const car of view.cars) {
        const s = s0 + car.length / 2, bogie = car.length / 2 - 2.85;
        pa.copy(ctx.track.at(s - bogie, traffic.laneAt(o, s - bogie), .38));
        pb.copy(ctx.track.at(s + bogie, traffic.laneAt(o, s + bogie), .38));
        placeCar(car.object, pa, pb); car.setDoors(o.stopped && !!side, side ?? undefined, side ? openness : 0); s0 += car.length;
      }
      if (point && side && openness === 1 && o.v === 0 && o.station != null) {
        platformBoardingTrains(ctx, true).push({train: view.group, station: o.station,
          left: point.depart + o.delay - clock - DOOR_TRAVEL});
      }
      const tail = o.head + o.length, distance = o.head > ps ? o.head - ps : tail > ps ? 0 : ps - tail;
      proximity = Math.max(proximity, Math.max(0, 1 - distance / 60) * Math.min(1, (ctx.state.train.v + o.v) / 8));
    }
    if (!skipping) ctx.events.emit('oncomingPass', { proximity });
    return true;
  };
  return {
    update, reset,
    spans: () => traffic?.trains.filter(o => o.active && o.v > .1).map(o => ({ head: o.head, tail: o.head + o.length })) ?? [],
    debug: () => traffic?.trains.map(o => ({ id: o.id, label: o.spec.label, head: Math.round(o.head), len: Math.round(o.length), lat: +traffic!.laneAt(o, o.head).toFixed(1), kmh: Math.round(o.v * 3.6), active: o.active, started: o.active || o.finished, done: o.finished, phase: o.stopped ? 'stopped' : o.v < .1 ? 'held' : 'cruise', stop: o.station, delay: Math.round(o.delay) })),
  };
}
