import type { Opening, Street } from './street-network';

// 交点の中心線が実際に交差する場合に限り、枝道の幅の分だけ高欄を分割する。
// from/to は道なりの距離。丁字路の反対側の高欄は残し、川へ向けて開けない。
export function railPanels(from: number, to: number, side: number, crossings?: Opening[]) {
  const panels: [number, number][] = [];
  let cursor = from;
  for (const opening of crossings ?? []) {
    // 白線基準の開口に、厚さ0.3mの高欄自身の半幅を足す。
    const start = opening.from - .15, end = opening.to + .15;
    if (opening.side !== side || end < cursor || start >= to) continue;
    if (start > cursor) panels.push([cursor, start]);
    cursor = Math.max(cursor, end);
    if (cursor >= to) break;
  }
  if (cursor < to) panels.push([cursor,to]);
  return panels;
}

// 路面の持ち上げだけを交差面の手前で徐々に戻す。両方の道路の基準標高は共通。
// 桁の有無・手すりの判定にはこれを使わない。水際の構造物は地表の高さに追従する。
export function junctionRise(along: number, crossings?: Opening[]) {
  let factor = 1;
  for (const { from, to } of crossings ?? []) {
    const distance = Math.max(from - along, along - to);
    const t = Math.max(0, Math.min(1, (distance - 1.5) / 8));
    factor = Math.min(factor, t * t * (3 - 2 * t));
  }
  return factor;
}

// OSM の way が交点の直前で切り替わる例。幅と向きが連続する一意の相手へだけ
// 交差口と取付勾配を引き継ぐ。長さの短い隣接区間を川の上で突然持ち上げない。
export function continueBankJoins(lanes: Street[], joins: Map<Street, Opening[]>) {
  type End = { lane: Street; at: number; sign: number; dx: number; dy: number };
  const ends = new Map<string, End[]>();
  for (const lane of lanes) {
    const p = lane.pc;
    if (p.length < 4 || lane.cls === 4) continue;
    let length = 0;
    for (let i = 2; i < p.length; i += 2) length += Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]);
    for (const sign of [1,-1]) {
      const i = sign > 0 ? 0 : p.length-2;
      const x = p[i+2*sign]-p[i], y = p[i+2*sign+1]-p[i+1], d = Math.hypot(x,y);
      if (d < .1) continue;
      const key = p[i].toFixed(2) + '/' + p[i+1].toFixed(2);
      const list = ends.get(key) ?? [];
      list.push({ lane, at: sign > 0 ? 0 : length, sign, dx: x/d, dy: y/d });
      ends.set(key,list);
    }
  }
  const pending = new Map<Street, Opening[]>();
  for (const list of ends.values()) {
    if (list.length !== 2) continue;
    const [a,b] = list;
    if (a.lane === b.lane || a.lane.cls !== b.lane.cls || Math.abs(a.lane.w-b.lane.w) > .1 ||
        a.dx*b.dx+a.dy*b.dy > -.92) continue;
    for (const end of list) {
      const other = end === a ? b : a, sign = -end.sign*other.sign;
      for (const o of joins.get(end.lane) ?? []) {
        if (o.from > end.at+9.5 || o.to < end.at-9.5) continue;
        const u = other.at+sign*(o.from-end.at), v = other.at+sign*(o.to-end.at);
        const add = pending.get(other.lane) ?? [];
        add.push({ from: Math.min(u,v), to: Math.max(u,v), side: o.side * sign });
        pending.set(other.lane, add);
      }
    }
  }
  for (const [lane, openings] of pending)
    joins.set(lane, [...joins.get(lane) ?? [], ...openings].sort((a,b) => a.from-b.from));
}

// 折れ線の内角で直線の高欄をそのまま重ねると、最後の1本が次の車線内へ伸びる。
// 実際のワールド座標で2本の高欄の中心線が出会う点までに収める。外角は切らない。
export function innerRailInset(road: {x: number; z: number}[], i: number, side: number, radius: number) {
  if (i <= 0 || i >= road.length-1) return 0;
  const a = road[i-1], b = road[i], c = road[i+1];
  const x = b.x-a.x, y = b.z-a.z, u = c.x-b.x, v = c.z-b.z;
  const base = Math.hypot(x,y)*Math.hypot(u,v) + x*u+y*v;
  return base < 1e-6 ? 0 : Math.max(0, side*(x*v-y*u) * radius/base);
}
