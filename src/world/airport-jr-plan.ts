import { aiClosingDoors, dwellingDoors, openingDoors } from '../core/door-motion';
// りんくうタウン〜関西空港の離合専用。プレイヤーや南海対向列車の運行は変更しない。
import { profileLat } from '../route/service';
import type { Route, Station } from '../route/types';
import type { CounterTrain } from './oncoming-timetable';

export type JrType = 'haruka' | 'rapid';
export const jrCars = (type: JrType) => type === 'haruka' ? 9 : 4;
export const JR_CAR_LENGTH = 20.8;
const center = (st: Station) => (st.platform.from + st.platform.to) * .5;
const time = (hhmm: number) => 3600 * Math.floor(hhmm / 100) + 60 * (hhmm % 100);

// 平日に遊べる時間帯の代表便のみを参考にする。再現ダイヤではない。
// 空港行のはるかはりんくうタウン通過なので、空港到着時刻から逆算する。
const fromAirport = { rapid: [804, 1002, 1033, 1729, 1759, 2138, 2209], haruka: [727, 1016, 1114, 1746, 1816, 2125, 2216] };
const toAirport = { rapid: [723, 957, 1012, 1711, 1727, 1741, 2115, 2132], haruka: [741, 1005, 1723, 2127] };

// 上りのうち22:09発は大阪環状線に直通しない。
export const rapidDestination = (toKix: boolean, anchor: number) => toKix ? '関西空港' : anchor === 2209 ? '天王寺' : '大阪方面';

export function airportJrPath(route: Route) {
  if (route.lineId !== 'airport' || !route.airportBridge) return;
  const rinku = route.stations.find(st => st.name === 'りんくうタウン');
  const kix = route.stations.find(st => st.name === '関西空港');
  if (!rinku || !kix) return;
  const toKix = center(kix) < center(rinku); // 自列車はなんば方面、JRは関空行き
  const jr = (name: string) => route.extraTracks?.find(t => t.id === 'jr-' + name + (toKix ? '-down' : '-up'));
  const rk = jr('rinku'), ka = jr('kansai');
  if (!rk || !ka) return;
  const low = toKix ? kix : rinku, high = toKix ? rinku : kix;
  // プレイヤーの後部が交差部を過ぎてから離合を扱う。移動中に線路が変わるのは
  // 駅の外だけ。曲線を短絡させず、描画側と同じ既設の JR 追加線を台車ごとにたどる。
  const gate = toKix ? ka.to + 240 : center(rinku) + 320;
  const lat = (s: number) => {
    for (const t of [rk, ka]) if (s >= t.from && s <= t.to) return profileLat(t.lat, s);
    return 4; // 構内の合流点どうしの間は南海と共用する対向線
  };
  return { toKix, low, high, gate, lat, from: Math.min(ka.from, rk.from), to: Math.max(ka.to, rk.to) };
}
export type JrPath = NonNullable<ReturnType<typeof airportJrPath>>;

/** 短い区間の景観用速度曲線。空港構内は低速、快速は両駅停車、はるかはりんくうを通過。 */
export function jrMotion(path: JrPath, type: JrType, anchor: number) {
  const length = jrCars(type) * JR_CAR_LENGTH;
  const pass = type === 'haruka', duration = pass ? 305 : 346;
  const departure = time(anchor) - (path.toKix && pass ? duration : 0);
  const origin = center(path.high) - length / 2, goal = center(path.low) - length / 2;
  // 区間ごとに速度を一次補間し、積分値が駅間距離になるよう巡航速度を解く。
  const knots = (peak: number): [number, number][] => path.toKix
    ? [[0, pass ? peak : 0], [35, peak], [duration - 100, peak], [duration - 75, 12], [duration - 15, 12], [duration, 0]]
    : [[0, 0], [17, 12], [40, 12], [65, peak], [duration - 35, peak], [duration, pass ? peak : 0]];
  const integral = (v: number) => knots(v).reduce((sum, [t, speed], i, list) =>
    i ? sum + .5 * (speed + list[i - 1][1]) * (t - list[i - 1][0]) : sum, 0);
  const peak = (origin - goal - integral(0)) / (integral(1) - integral(0)), segments = knots(peak);
  const at = (clock: number) => {
    const t = clock - departure;
    if (t < 0) return path.toKix && pass ? undefined : { head: origin, v: 0, open: t < -4, doors: aiClosingDoors(-4 - t) };
    let head = origin;
    for (let i = 1; i < segments.length; i++) {
      const [a, u] = segments[i - 1], [b, v] = segments[i];
      if (t <= b) {
        const speed = u + (v - u) * (t - a) / (b - a);
        return { head: head - .5 * (u + speed) * (t - a), v: speed, open: false, doors: 0 };
      }
      head -= .5 * (u + v) * (b - a);
    }
    if (path.toKix) return { head: goal, v: 0, open: t > duration + 1, doors: openingDoors(t - duration - 1) };
    // 日根野方面へは快速だけが停車。連絡橋から見えなくなるまで JR 線を進む。
    const elapsed = t - duration, run = Math.max(0, elapsed - 25);
    const distance = pass ? elapsed * peak : .36 * run * run;
    if (goal - distance < path.from) return;
    return { head: goal - distance, v: pass ? peak : .72 * run, open: !pass && elapsed > 1 && elapsed < 21, doors: pass ? 0 : dwellingDoors(elapsed - 1, 21 - elapsed) };
  };
  return { type, anchor, length, departure, duration, at };
}
export type JrMotion = ReturnType<typeof jrMotion>;
export type JrTraffic = { trains: CounterTrain[]; laneAt: (train: CounterTrain, s: number) => number };

/** 分岐の手前まで含めた予約。別番線にいる列車には互いのホームを占有させない。 */
function obstructed(path: JrPath, car: JrMotion, head: number, other: CounterTrain, q: number, lane: JrTraffic['laneAt']) {
  const tail = head + car.length, rear = q + other.length;
  if (rear + 320 < head || tail + 320 < q) return false;
  const a = Math.max(path.from, Math.min(head, q)), b = Math.min(path.to, Math.max(tail, rear));
  for (let s = a; s <= b; s += 10) if (Math.abs(path.lat(s) - lane(other, s)) < 3.4) return true;
  return false;
}

/** 既存南海便優先。実際の遅れも考慮して合流・通過までの空きを一度確認する。 */
function clear(path: JrPath, car: JrMotion, traffic: JrTraffic, now: number) {
  for (let t = now; t < car.departure + car.duration + 40; t += 4) {
    const a = car.at(t);
    if (!a) continue;
    for (const train of traffic.trains) {
      if (train.finished) continue;
      const b = train.plan.at(t - train.delay);
      if (b && obstructed(path, car, a.head, train, b.head, traffic.laneAt)) return false;
    }
  }
  return true;
}

/** 1回の運転で候補は最大1本。該当便・間隔がなければ無理に出さない。 */
export function createJrEncounter(path: JrPath) {
  let chosen: JrMotion | undefined, done = false;
  function reset() { chosen = undefined; done = false; }
  function update(clock: number, ps: number, playerLength: number, traffic: JrTraffic) {
    if (done || ps - playerLength < path.gate) return;
    if (!chosen) {
      const examples = path.toKix ? toAirport : fromAirport;
      const candidates = (['rapid', 'haruka'] as const).flatMap(k => examples[k].map(t => jrMotion(path, k, t)));
      chosen = candidates.filter(c => {
        const lead = c.departure - clock;
        if (lead >= 215 || lead <= -220) return false;
        // 関空行きの「はるか」は通過時刻までりんくうにいない。途中始発や遅れで
        // 進入時に至近に現れないよう、自列車が線内最高速で進む場合の距離を引く。
        const head = c.at(clock)?.head ?? c.at(c.departure)!.head - lead * 110 / 3.6;
        return head - ps > 2450;
      }).sort((a, b) => Math.abs(a.departure - clock) - Math.abs(b.departure - clock))
        .find(c => clear(path, c, traffic, clock));
      if (!chosen) { done = true; return; }
    }
    const pose = chosen.at(clock);
    if (!pose) return;
    const { head } = pose, tail = head + chosen.length;
    if (tail < ps - 500 - playerLength || head < path.from || tail > path.to) { done = true; return; }
    if (head > ps + 2400) return;
    // 予測外の遅れ・急なリスタートでも南海列車との重なりは許さない。
    if (traffic.trains.some(o => o.active && obstructed(path, chosen!, head, o, o.head, traffic.laneAt))) {
      done = true; return;
    }
    return { ...pose, tail, type: chosen.type, anchor: chosen.anchor };
  }
  return { reset, update };
}
