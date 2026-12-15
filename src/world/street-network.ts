// 地上道路だけを扱う。空中の桁・道路トンネル・鉄道の経路や判定には触れない。
import type { crossingSpans, RoadApproaches } from './crossing-roads';
import { CROSSING_END, joinCrossing } from './road-profile';

type Gate = ReturnType<typeof crossingSpans>[number];
export type Street = { pc: number[]; w: number; cls: number; first: number; last: number };
type Candidate = { lane: Street; head: boolean; error: number; side: -1 | 1; pc: number[]; rest?: number[] };
type Permitted = (s: number, l: number, w: number) => boolean;

function approachShape(path: number[], index: number, step: number, s: number, edge: number, side: -1 | 1) {
  const head = step > 0, middle = index > 0 && index < path.length - 2;
  const rest = middle ? (head ? path.slice(0, index + 2) : path.slice(index)) : undefined;
  const pc = middle ? (head ? path.slice(index) : path.slice(0, index + 2)) : path.slice();
  while (pc.length > 4 && (pc[head ? 1 : pc.length - 1] - edge) * side <= CROSSING_END + .3)
    pc.splice(head ? 0 : pc.length - 2, 2);
  // 2頂点だけの短いwayでも、端が踏切床板の内側なら除去してから外向きに接続。
  // 道路を折り返さず、粗い地図でも停車中の車の下（13mまで）は直線にする。
  const start = head ? 0 : pc.length - 2, depth = (pc[start + 1] - edge) * side;
  if (depth <= CROSSING_END + .3) pc.splice(start, 2);
  if (depth <= CROSSING_END + .3 || depth > 13.3) {
    if (head) pc.unshift(s, edge + side * 13); else pc.push(s, edge + side * 13);
  }
  joinCrossing(pc, head, s, edge, side);
  return { head, pc, rest };
}

/** 延長の推定中心線ではなく、実際に描く舗装の接続部を検査する。 */
function approachAllowed(pc: number[], head: boolean, edge: number, side: -1 | 1, width: number, allowed: Permitted) {
  const step = head ? 2 : -2;
  for (let i = head ? 0 : pc.length - 2; i + step >= 0 && i + step < pc.length; i += step) {
    const a = (pc[i + 1] - edge) * side, b = (pc[i + step + 1] - edge) * side;
    if (a >= 21) return true;
    if (b <= a) return a >= 19;
    const t = Math.min(1, (21 - a) / (b - a));
    const n = Math.max(1, Math.ceil(t * Math.hypot(pc[i + step] - pc[i], b - a) / 1.5));
    for (let k = 0; k <= n; k++) {
      const u = t * k / n;
      if (!allowed(pc[i] + (pc[i + step] - pc[i]) * u, edge + side * (a + (b - a) * u), width)) return false;
    }
    if (i + step * 2 < 0 || i + step * 2 >= pc.length) return b >= 19;
  }
  return false;
}

/**
 * OSMで踏切の前後を別のwayで描いた例。単にいちばん近い端をつなぐのではなく、
 * ①踏切を向く端または丁字の角、②線路端までの延長線、③幅と高さ、④対岸の裏付けで判定。
 * 反対側にも候補または地図上の横断路が必要。曖昧・片側だけなら袋小路のまま残す。
 */
export function linkSplitCrossings(
  lanes: Street[], gates: Gate[], approaches: RoadApproaches, allowed: Permitted,
) {
  for (const gate of gates) {
    const { c, lo, hi } = gate, w = c.roadWidth ?? 6;
    const linked = approaches.get(c.id)!;
    if (c.foot || linked.every(Boolean)) continue;
    const candidates: [Candidate[], Candidate[]] = [[], []];
    for (const lane of lanes) {
      const { pc, cls } = lane;
      if (cls === 4 || lane.w < w * .65 || lane.w > w * 1.45) continue;
      for (let i = 0; i < pc.length; i += 2) {
        const offset = pc[i] - c.s;
        if (Math.abs(offset) > 8) continue;
        const k = pc[i + 1] < lo ? 0 : 1, side = k ? 1 : -1, edge = k ? hi : lo;
        const depth = (pc[i + 1] - edge) * side;
        if (linked[k] || depth < 4 || depth > 16) continue;
        for (const step of [-2, 2]) {
          const j = i + step;
          if (j < 0 || j >= pc.length) continue;
          const ds = pc[j] - pc[i], dl = (pc[j + 1] - pc[i + 1]) * side;
          if (dl < .8 || dl < .8 * Math.hypot(ds, dl)) continue;
          if (i > 0 && i < pc.length - 2) {
            // 折れ線の途中は線路沿いの道に曲がる角だけ。通過する道の中途には接続しない。
            const u = pc[i - step] - pc[i], v = pc[i - step + 1] - pc[i + 1];
            if (Math.abs(u) < .93 * Math.hypot(u, v)) continue;
          }
          const error = Math.abs(offset - depth * ds / dl);
          if (error > Math.min(w * .6, 3.75)) continue;
          let end = j;
          while (end + step >= 0 && end + step < pc.length && (pc[end + step + 1] - pc[end + 1]) * side > 0 &&
              (pc[end + 1] - edge) * side < 20) end += step;
          if ((pc[end + 1] - edge) * side < 19) continue;
          const width = Math.max(lane.w, w);
          const shape = approachShape(pc, i, step, c.s, edge, side);
          if (approachAllowed(shape.pc, shape.head, edge, side, width, allowed)) candidates[k].push({ lane, error, side, ...shape });
        }
      }
    }
    if (candidates.some((v, k) => !linked[k] && v.length !== 1)) continue;
    const [a, b] = candidates;
    if (a.length && b.length && (a[0].lane === b[0].lane || a[0].error + b[0].error > 4)) continue;
    for (const [{ lane, pc, rest, head, side }] of candidates.filter(q => q.length)) {
      // 丁字路で横に続く部分は独立させ、踏切へ向く部分だけを曲げる。
      if (rest) lanes.push({ ...lane, pc: rest, ...(head ? { last: lane.w } : { first: lane.w }) });
      lane.pc = pc;
      if (head) lane.first = w; else lane.last = w;
      linked[side < 0 ? 0 : 1] = true;
    }
  }
}

type Section = { street: Street; s: number; l: number; ds: number; dl: number; len: number; before: number; i: number };
export type Opening = { from: number; to: number; side: number };

/**
 * 舗装帯の交点。地図上で既に交差している道路だけが対象。長い街路が別のwayに
 * 分かれていても、側溝と外側線は実際に接続する側だけ、相手の道幅の分だけ開ける。
 * 3m刻みの点の組合せを総当たりしない。通常の舗装は近景だけ、河岸の橋は別途その到達範囲で計算する。
 */
export function streetOpenings(lanes: Street[], atGrade: (s: number, l: number) => boolean, reach = 90, tipInset = .1) {
  const limit = reach + tipInset;
  const stride = 2 * Math.ceil(limit / 18) + 1;
  const grid = new Map<number, Section[]>(), result = new Map<Street, Opening[]>();
  function open(a: Section, b: Section, u: number, v: number, sin: number, cos: number) {
    const d = a.before + u * a.len;
    const half = (b.street.w / 2 + .18) / Math.abs(sin);
    for (const way of [-1, 1]) {
      // 丁字の枝道がそこで終わる場合、反対側は開けない。
      if (way < 0 && v * b.len < .1 && b.i === 0) continue;
      if (way > 0 && (1 - v) * b.len < .1 && b.i + 4 === b.street.pc.length) continue;
      const side = Math.sign(sin) * way;
      const center = d + side * a.street.w / 2 * cos / sin;
      const holes = result.get(a.street) ?? [];
      holes.push({ from: center - half, to: center + half, side });
      result.set(a.street, holes);
    }
  }
  function test(a: Section, b: Section) {
    if (a.street === b.street) return;
    const det = a.ds * b.dl - a.dl * b.ds, k = a.len * b.len;
    if (Math.abs(det) < .42 * k) return; // 併走や浅い合流は交差点ではない。
    const s = b.s - a.s, l = b.l - a.l;
    const u = (s * b.dl - l * b.ds) / det, v = (s * a.dl - l * a.ds) / det;
    // 通常は丸め誤差だけを吸収。河岸の丁字では、舗装が本線の内側まで
    // 到達していても、枝道の終点が中心線より少し手前になっていることがある。
    // 片方が本当に端点で、もう一方の線分上に着地するときだけ許す。
    const within = (f: Section, t: number, inset: number) =>
      t * f.len >= -(f.i === 0 ? inset : .1) &&
      (t-1)*f.len <= (f.i+4 === f.street.pc.length ? inset : .1);
    if (!(within(a,u,.1) && within(b,v,Math.min(tipInset,a.street.w/4))) &&
        !(within(b,v,.1) && within(a,u,Math.min(tipInset,b.street.w/4)))) return;
    const x = a.s + a.ds * u, y = a.l + a.dl * u;
    if (Math.abs(y) > reach || !atGrade(x, y)) return;
    const cos = (a.ds * b.ds + a.dl * b.dl) / k;
    open(a, b, u, v, det / k, cos);
    open(b, a, v, u, -det / k, cos);
  }
  for (const street of lanes) {
    if (street.cls === 4) continue;
    const { pc } = street;
    let before = 0;
    for (let i = 0; i < pc.length - 2; i += 2) {
      const s = pc[i], l = pc[i + 1], ds = pc[i + 2] - s, dl = pc[i + 3] - l;
      const len = Math.hypot(ds, dl);
      const a = { street, s, l, ds, dl, len, before, i };
      before += len;
      if (len < .05 || Math.min(l, l + dl) > limit || Math.max(l, l + dl) < -limit) continue;
      const x0 = Math.floor((Math.min(s, s + ds) - tipInset) / 18), x1 = Math.floor((Math.max(s, s + ds) + tipInset) / 18);
      const y0 = Math.floor(Math.max(-limit, Math.min(l, l + dl) - tipInset) / 18);
      const y1 = Math.floor(Math.min(limit, Math.max(l, l + dl) + tipInset) / 18);
      const seen = new Set<Section>();
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const key = x * stride + y, cell = grid.get(key) ?? [];
        for (const b of cell) if (!seen.has(b)) { test(a, b); seen.add(b); }
        cell.push(a); grid.set(key, cell);
      }
    }
  }
  // 同一交点の前後2区間から重複して得た範囲をまとめる。
  for (const [lane, holes] of result) {
    const union: Opening[] = [];
    for (const h of holes.sort((a, b) => a.side - b.side || a.from - b.from)) {
      const last = union[union.length - 1];
      if (last && last.side === h.side && h.from < last.to + .15) last.to = Math.max(last.to, h.to);
      else union.push(h);
    }
    result.set(lane, union);
  }
  return result;
}
