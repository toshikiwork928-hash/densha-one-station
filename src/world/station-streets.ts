// この区間だけホーム長の都合で踏切を駅の外に移している（route/routes/kishiwada）。
// 近くの無関係な路地に代替接続せず、地図の同じ街区を線路方向に伸縮して合わせる。
// 位置の基準は OSM 折れ線と複線中央の交点。線路、停車位置、踏切機器の座標は変えない。
import type { OsmData } from './osm-town';
import type { RoadRow } from './road-collision';

const districts = [
  { name: '田治米忠岡線', source: 2059.37, gate: 2150, from: 1750, to: 2440 },
  { name: '春木若松荒木線', source: 3508.33, gate: 3545, from: 3230, to: 3660 },
];

// 駅前の側道と春木南の両側の道路。線路内に寄った交点を、遮断機・停止線・
// 車1台分の外へ下げる。角で折れ曲がるwayは分割し、横断路の方向を保つ。
function frontages(p: number[], width: number): number[][] {
  const out: number[][] = [];
  let part = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const a = p[i - 2], b = p[i], l = p[i - 1], r = p[i + 1];
    const side = l < 0 ? -1 : 1, edge = l < 0 ? 0 : 4;
    const s = [2150, 3545, 4090].find(x => {
      if (Math.abs(b - a) < 9 || Math.abs(r - l) * 4 > Math.abs(b - a) ||
          x < Math.min(a, b) - 7 || x > Math.max(a, b) + 7) return false;
      const d = (l + (r - l) * (x - a) / (b - a) - edge) * side;
      return d > 3 && d < 19;
    });
    if (s === undefined) { part.push(b, r); continue; }
    const from = Math.abs(a - s) < 7 ? s : a, to = Math.abs(b - s) < 7 ? s : b;
    if (from === s && part.length > 2) out.push(part);
    if (from === s) part = [];
    // 線路沿いの車道を一気に折り曲げず、駅から離れるほど元の地図へ戻す。
    const points = [-36, -26, -16, -7, 0, 7, 16, 26, 36].map(d => s + d)
      .filter(x => x > Math.min(from, to) && x < Math.max(from, to));
    if (from > to) points.reverse();
    if (from === s) points.unshift(s);
    points.push(to);
    for (const x of points) {
      const t = Math.max(0, Math.min(1, (Math.abs(x - s) - 7) / 29));
      const lat = l + (r - l) * (x - a) / (b - a);
      const setBack = 13 + width / 2 - side * (lat - edge);
      part.push(x, lat + side * setBack * (1 - t * t * (3 - 2 * t)));
    }
    if (to === s) { out.push(part); part = [b, r]; }
  }
  if (part.length > 2) out.push(part);
  // 踏切の駅側はホームの裏（線路から6.55m）に沿って進み、駅舎を避けて広場の縁に合わせる。
  for (const part of out) for (let i = 0; i < part.length; i += 2) {
    const s = part[i], x = (s < 3000 ? 2150 : 3545) - s;
    const l = part[i + 1], side = l < 0 ? -1 : 1, edge = side < 0 ? 0 : 4;
    const d = (l - edge) * side;
    // 春木の線路沿い。地図を直線に間引いた区間でも、車道が鉄道用地の内側に入らないようにする。
    if (s > 3545 && s < 3660 && d > 3 && d < 7.5) part[i + 1] = edge + side * 7.5;
    if (x <= 10 || x > 175 || d < 3 || d > 23) continue;
    const t = Math.min(1, (x - 10) / 94);
    part[i + 1] = edge + side * Math.max(d, 13 + width / 2 + 6.5 * t * t * (3 - 2 * t));
  }
  return out;
}

export function alignStationStreets(data: OsmData): OsmData {
  const knots: [number, number][] = [];
  for (const { name, source, gate, from, to } of districts) {
    // 地図を取り直した際、既に補正されていたり別の区間だったりすれば何もしない。
    if (!data.roads.some(([, , n, raw]) => {
      if (n !== name) return false;
      const p = raw as number[];
      for (let i = 2; i < p.length; i += 2) {
        const a = p[i - 1], b = p[i + 1];
        if ((a < 2) === (b < 2)) continue;
        const s = p[i - 2] + (p[i] - p[i - 2]) * (2 - a) / (b - a);
        if (Math.abs(s - source) < 1) return true;
      }
      return false;
    })) continue;
    // 取付部は平行移動。その外側だけ圧縮・伸長し、隣の踏切・川・跨線橋の手前で元に戻す。
    knots.push([from, 0], [source - 38, gate - source], [source + 38, gate - source], [to, 0]);
  }
  if (!knots.length) return data;
  const shift = (s: number) => {
    for (let i = 1; i < knots.length; i++) {
      const [a, u] = knots[i - 1], [b, v] = knots[i];
      if (s >= a && s <= b) return s + u + (v - u) * (s - a) / (b - a);
    }
    return s;
  };
  // 長い直線でも折れ線上のすべての分岐が同じ場所に移るよう、勾配が変わる点で分割する。
  const path = (p: number[], loop = false) => {
    const out: number[] = [];
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length, x = p[i], y = p[j];
      out.push(shift(x), p[i + 1]);
      if ((!j && !loop) || x === y) continue;
      for (let k = 0; k < knots.length; k++) {
        const [s, d] = knots[x < y ? k : knots.length - k - 1];
        if (s > Math.min(x, y) && s < Math.max(x, y))
          out.push(s + d, p[i + 1] + (p[j + 1] - p[i + 1]) * (s - x) / (y - x));
      }
    }
    return out;
  };
  const buildings = data.buildings.map(row => {
    const [s, l, len, wid, angle] = row, x = shift(s);
    if (x === s) return row;
    // 圧縮した側では外接矩形の長辺方向だけでなく横幅も合わせ、隣家の敷地に張り出さない。
    const scale = Math.min(1, (shift(s + 1) - shift(s - 1)) / 2);
    const a = angle * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const long = Math.hypot(scale * cos, sin);
    return [x, l, len * long, wid * scale / long, Math.atan2(sin, scale * cos) * 180 / Math.PI, ...row.slice(5)];
  });
  return {
    ...data, buildings,
    roads: data.roads.flatMap(([cls, w, name, p]): RoadRow[] => {
      const street = path(p as number[]);
      return (cls === 3 || cls === 2 ? frontages(street, w as number) : [street])
        .map(pc => [cls, w, name, pc]);
    }),
    areas: data.areas.map(([type, p]) => [type, path(p as number[], true)]),
    landmarks: data.landmarks.map(([type, s, ...rest]) => [type, shift(s as number), ...rest]),
  };
}
