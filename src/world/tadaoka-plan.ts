// 忠岡のランドマーク街区。基準線は泉大津→岸和田、s は同コースの距離、横位置 d は
// 複線中央から西を正とした距離[m]。実測の地籍ではなく、踏切・幹線・高架・今池と
// 競輪場を目印に間の町割りを演出。交差点は座標の近さではなく節点の共有で決まる。
import type { Route } from '../route/types';
import { kishiwada } from '../route/routes/kishiwada';
import { sectionFrame } from './section-frame';
import type { OsmData } from './osm-town';
import { clippedStreets, CROSSING_END } from './road-profile';

export function tadaokaEnabled(route: Route) {
  return ['忠岡','春木'].every(name => route.stations.some(st => st.name === name));
}

export type Junction = {
  s: number; l: number; base: number; d: number;
  gate?: string; mouths: Mouth[];
};
export type Mouth = { node: Junction; to: Junction; w: number; cut: number };
export type Link = { a: Mouth; b: Mouth; frontage: boolean; };
export type TadaokaPlan = NonNullable<ReturnType<typeof makeTadaokaPlan>>;

export function makeTadaokaPlan(route: Route) {
  const frame = sectionFrame(kishiwada, route);
  if (!frame || !tadaokaEnabled(route)) return;
  const { mapS, mapL } = frame;
  const [lo, hi] = [mapS(3068), mapS(1480)].sort((a,b) => a-b);
  const within = (s: number, pad = 0) => s >= lo - pad && s <= hi + pad;
  const nodes: Junction[] = [], links: Link[] = [];
  const node = (base: number, d: number, gate?: string): Junction => {
    const n: Junction = { base, d, s: mapS(base), l: mapL(d + 2), gate, mouths: [] };
    nodes.push(n);
    return n;
  };
  const connect = (x: Junction, y: Junction, w: number, frontage = false) => {
    const a = { node:x, to:y, w, cut:0 }, b = { node:y, to:x, w, cut:0 };
    x.mouths.push(a); y.mouths.push(b);
    links.push({ a, b, frontage });
  };
  // 一行=鉄道とほぼ直交する筋。最初の二列は分岐の開始・終了通り番号。
  // 横断道路は線路際の停止線から直角に取り付け、住宅地で地図の方向へ戻す。
  type Row = [number, number, ...[number,number][]];
  const district = (side: number, widths: number[], rows: Row[]) => {
    const lines: Junction[][] = [];
    for (const [start, end, ...row] of rows) {
      const cross = route.crossings?.find(c => Math.abs(c.s - mapS(row[0][0])) < .01);
      const street = row.map(([s,d]) => node(s, d * side));
      const w = cross?.roadWidth ?? (row[0][0] === 2010 && side > 0 ? 7.2 : 5.2);
      if (cross) connect(node(row[0][0], (2 + CROSSING_END) * side, cross.id), street[0], w);
      for (let j = start; j < end; j++) connect(street[j], street[j + 1], w);
      for (const [j, n] of street.entries()) {
        const line = lines[j] ??= [];
        if (line.length && !(side < 0 && j >= 2 && row[0][0] === 2851)) connect(line[line.length-1], n, widths[j], true);
        line.push(n);
      }
    }
    return lines;
  };
  // 西口。駅前のタクシー乗り場の外縁を通す。南側の横断路は今池を西へ回り込まず、
  // 池の北岸沿いをたどって堺阪南線までつなぐ。
  const west = district(1, [6.4,5.2,5.6,9.2,5.6], [
    [0,4,[1505,28],[1497,65],[1496,104],[1496,159],[1496,238]],
    [1,3,[1607,29],[1596,68],[1586,104],[1584,152],[1585,233]],
    [0,4,[1700,28],[1682,66],[1660,103],[1637,149],[1608,230]],
    [0,1,[1812,29],[1792,65],[1776,104],[1767,139],[1761,223]],
    [0,3,[1919,40],[1912,72],[1910,106],[1900,133],[1900,220]],
    [0,2,[2010,42],[2001,77],[1987,107],[1980,133],[1971,221]],
    [1,4,[2078,42],[2068,77],[2053,106],[2041,135],[2004,225]],
    [0,4,[2150,31],[2137,71],[2117,106],[2096,144],[2056,223]],
    [0,1,[2222,27],[2206,68],[2197,110],[2172,154],[2147,224]],
    [0,4,[2314,27],[2301,67],[2283,112],[2257,167],[2224,234]],
    [1,4,[2413,28],[2392,60],[2373,115],[2345,181],[2322,243]],
    [0,4,[2520,27],[2483,50],[2445,175],[2432,194],[2410,254]],
    [0,1,[2616,26],[2582,50],[2567,180],[2535,210],[2516,267]],
    [0,2,[2671,26],[2645,57],[2625,142],[2600.6,227],[2583,278]],
    [0,1,[2755,27],[2741,63]],
  ]);
  // 東側。住宅から駅前商店、小工場へ。高架取付の低い側は下道を横断させない。
  district(-1, [5.8,6.2,5.3,5.2,7.8,5.3], [
    [0,5,[1501,26],[1497,67],[1497,103],[1498,154],[1498,215],[1499,285]],
    [0,1,[1591,27],[1599,64],[1603,108],[1610,159],[1624,217],[1633,283]],
    [0,5,[1700,29],[1719,63],[1739,105],[1765,151],[1796,208],[1832,281]],
    [0,2,[1782,29],[1798,67],[1822,104],[1844,148],[1861,208],[1886,279]],
    [1,5,[1887,26],[1895,67],[1910,100],[1927,144],[1959,208],[1988,280]],
    [0,1,[1968,24],[1981,62],[2000,94],[2017,144],[2048,214],[2076,280]],
    [0,2,[2058,23],[2075,58],[2095,96],[2117,146],[2153,212],[2180,279]],
    [0,5,[2150,27],[2164,59],[2186,102],[2211,153],[2243,215],[2274,282]],
    [1,4,[2242,27],[2258,65],[2276,105],[2299,157],[2326,217],[2359,281]],
    [0,3,[2344,28],[2353,65],[2373,105],[2393,156],[2419,213],[2450,277]],
    [0,1,[2431,27],[2448,65],[2466,104],[2489,150],[2511,210],[2543,275]],
    [0,5,[2520,26],[2534,65],[2554,103],[2576,149],[2605,205],[2641,272]],
    [1,5,[2608,27],[2618,60],[2635,103],[2656,146],[2686,201],[2722,269]],
    [0,5,[2688,27],[2698,59],[2707,99],[2716,142],[2732,201],[2762,268]],
    [0,1,[2788,27],[2797,59]],
    [0,5,[2851,28],[2868,63],[2878,103],[2895,145],[2912,201],[2937,268]],
    [1,5,[2940,26],[2950,64],[2961,104],[2981,150],[3004,207],[3024,271]],
    [0,1,[3044,26],[3041,65]],
  ]);
  // 外周は枝道どうしを接続。幹線は視野の外まで続ける。
  const end = (i: number) => west[i].at(-1)!;
  // 競輪場の第一駐車場。手前の外周通路まで接続し、住宅街の道を行き止まりにしない。
  const parkingIn=node(2780.8,27), parkingOut=node(2780.8,63);
  connect(end(0), parkingIn, 5.5);
  connect(parkingIn,parkingOut,5.5);
  connect(parkingOut,end(1),5.5);
  connect(end(2), end(3), 6.2);
  connect(end(3), end(4), 6);
  const join = node(2709.4,261), coast = node(2889,254), outer = node(3016,246);
  connect(end(3), join, 9.2);
  connect(join, coast, 9.2, true);
  connect(coast, outer, 9.2, true);
  const upper = node(2685,302), lower = node(3010,301);
  connect(end(4), upper, 5.2);
  connect(upper, lower, 5.2, true);
  connect(lower, outer, 5.2);
  // 旧市街との境界。1本の長い way が試走区間をまたぐ場合も切り離す。
  const exterior = (data: OsmData): OsmData => ({
    ...data,
    roads: data.roads.flatMap(([k,w,name,p]) => [
      ...clippedStreets(p as number[], -Infinity, lo, x=>x,x=>x),
      ...clippedStreets(p as number[], hi, Infinity, x=>x,x=>x),
    ].map(path=>[k,w,name,path])),
    buildings: data.buildings.filter(b => !within(b[0], Math.hypot(b[2],b[3])*.5 + 1)),
    areas: data.areas.filter(([k,p]) => k === 'water' || !(p as number[]).some((x,i)=>i%2===0 && within(x))),
  });
  return { nodes, links, within, exterior, mapS, mapL };
}
