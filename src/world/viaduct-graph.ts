// 道路橋の接続。OSM の way ごとではなく、分岐点を共有する上下線を一つの断面列として扱う。
export type Highway = (number | number[])[];
export interface Grade { s: number; l: number; h: number }
export interface BridgeFork {
  main: [Grade[], Grade[]];
  sides: [Grade[], Grade[]];
  direction: number;
  width: number;
  rampWidth: number;
}

const pathOf = (row: Highway) => {
  const p = row[1] as number[], path: Grade[] = [];
  for (let i = 0; i < p.length; i += 3) path.push({ s: p[i], l: p[i + 1], h: p[i + 2] });
  return path;
};
const coincides = (a: Grade, b: Grade) => a.s === b.s && a.l === b.l;

/** 同じ幅・高さで同一点を通る本線の継ぎ目だけを共有断面にする。
 * 三叉以上の分岐、別桁指定、向きを折り返す側道、別の高さの道は結ばない。 */
export function joinDeckWays(rows: Highway[]): Highway[] {
  const paths = rows.map(pathOf), active = new Set(paths.map((_, k) => k));
  const node = (p: Grade) => `${p.s},${p.l}`;
  const degree = new Map<string, number>();
  for (const path of paths) for (let i = 0; i < path.length; i++) {
    const key = node(path[i]);
    const n = i === 0 || i === path.length - 1 ? 1 : 2;
    degree.set(key, (degree.get(key) ?? 0) + n);
  }
  for (let i = 0; i < paths.length; i++) {
    if (!active.has(i) || rows[i][2] === 1 || paths[i].length < 2) continue;
    const path = paths[i];
    for (const head of [false, true]) {
      let change = true;
      while (change) {
        change = false;
        const p = head ? path[0] : path.at(-1)!, back = head ? path[1] : path.at(-2)!;
        if (degree.get(node(p)) !== 2) break;
        for (const j of active) {
          const q = paths[j];
          if (j === i || rows[j][2] === 1 || rows[j][0] !== rows[i][0] || q.length < 2) continue;
          const same = (r: Grade) => coincides(p, r) && Math.abs(p.h - r.h) < .12;
          const end = same(q[0]) ? 0 : same(q.at(-1)!) ? q.length - 1 : -1;
          if (end < 0) continue;
          const fwd = end ? q.at(-2)! : q[1];
          const ux = p.s - back.s, uy = p.l - back.l, vx = fwd.s - p.s, vy = fwd.l - p.l;
          const lengths = Math.hypot(ux, uy) * Math.hypot(vx, vy);
          if (!lengths || ux * vx + uy * vy < lengths * .64) continue;
          const tail = end ? q.slice(0, -1).reverse() : q.slice(1);
          if (head) path.unshift(...tail.reverse()); else path.push(...tail);
          active.delete(j);
          change = true;
          break;
        }
      }
    }
  }
  return rows.flatMap((r, i) => !active.has(i) ? [] :
    [paths[i].length === (r[1] as number[]).length / 3 ? r : [r[0], paths[i].flatMap(p => [p.s, p.l, p.h])]]);
}

/** 旧スナップショットにも同じ補正を適用する。10m 刻み 5% × 120m の仮設取付部のうち、
 * 起点が太い橋の途中の実ノードに一致する側だけ除く。接近しただけの別桁・上下交差は除外。 */
export function resolveBridgeEnds(rows: Highway[]): Highway[] {
  const paths = rows.map(pathOf);
  return rows.map((row, k) => {
    const line = paths[k];
    if (row[2] === 1 || line.length < 26) return row;
    const cut = (start: number, dir: number) => {
      const end = start + dir * 12, q = line[end];
      for (let n = 0; n <= 12; n++) if (line[start + n * dir].h !== n * .5) return;
      for (let j = 0; j < rows.length; j++) {
        if (rows[j][2] === 1 || rows[j][0] <= row[0]) continue;
        const at = paths[j].findIndex(p => coincides(q, p) && p.h >= 8 && p.h <= 10);
        if (at > 0 && at < paths[j].length - 1) return paths[j][at];
      }
    };
    const a = cut(0, 1), b = cut(line.length - 1, -1);
    if (!a && !b) return row;
    const fixed = line.slice(a ? 12 : 0, b ? -12 : undefined);
    if (a) fixed[0] = a;
    if (b) fixed[fixed.length - 1] = b;
    return [row[0], fixed.flatMap(p => [p.s, p.l, p.h])];
  });
}

/** 例: 春木〜忠岡の府道。左右の取付路がそれぞれ別の本線車道に接続し、同じ側へ下る。
 * 実ノード・高さ・進行方向が全て一致した組だけで断面を共有する。 */
export function bridgeForks(rows: Highway[]) {
  const paths = rows.map(pathOf), used = new Set<number>(), forks: BridgeFork[] = [];
  const arms: { ramp: number; main: number; point: Grade; direction: number }[] = [];
  for (let i = 0; i < paths.length; i++) {
    const side = paths[i];
    if (rows[i][2] === 1 || side.length < 3) continue;
    if (side[0].h < side[side.length - 1].h) side.reverse();
    const point = side[0], end = side[side.length - 1];
    if (point.h < 8 || end.h > .5 || Math.abs(end.l - point.l) < 100) continue;
    for (let j = 0; j < paths.length; j++) {
      if (rows[j][2] === 1 || rows[j][0] <= rows[i][0]) continue;
      const ix = paths[j].findIndex(q => coincides(q, point) && Math.abs(q.h - point.h) < .2);
      if (ix > 0 && ix < paths[j].length - 1) arms.push({ ramp: i, main: j, point, direction: Math.sign(end.l - point.l) });
    }
  }
  for (const a of arms) for (const b of arms) {
    const ids = [a.main, b.main, a.ramp, b.ramp];
    if (new Set(ids).size !== 4 || ids.some(i => used.has(i)) || a.direction !== b.direction) continue;
    if (rows[a.main][0] !== rows[b.main][0] || rows[a.ramp][0] !== rows[b.ramp][0]) continue;
    if (Math.abs(a.point.h - b.point.h) > .25 || Math.abs(a.point.l - b.point.l) > 4 ||
      Math.abs(a.point.s - b.point.s) > 12 || (a.point.s - b.point.s) * a.direction >= 0) continue;
    const orient = (path: Grade[]) => (path[0].l - path[path.length-1].l) * a.direction > 0 ? path.slice().reverse() : path;
    const pair = ids.map(i => orient(paths[i]));
    if (pair.some(p => p.some((q, k) => k && (q.l - p[k - 1].l) * a.direction <= 0))) continue;
    if (pair.slice(0,2).some(p => p[0].h > .5 || p[p.length-1].h > .5)) continue;
    forks.push({ main: [pair[0], pair[1]], sides: [pair[2], pair[3]], direction: a.direction,
      width: (rows[a.main][0] as number) * 2 - 3.5, rampWidth: rows[a.ramp][0] as number });
    ids.forEach(i => used.add(i));
  }
  return { forks, rest: rows.filter((_, i) => !used.has(i)) };
}
