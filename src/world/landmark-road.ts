// Keep the Sakai shopping-center access connected outside the modeled solid building.
// Work in local route coordinates: this affects imagery, never the station/track layout.
type Bounds = { from: number; to: number; lat0: number; lat1: number };
type Point = readonly [number, number];
const EPS = 1e-6;

function detour(path: Point[], { from: x0, to: x1, lat0: y0, lat1: y1 }: Bounds): Point[] {
  const inside = ([x, y]: Point) => x > x0 + EPS && x < x1 - EPS && y > y0 + EPS && y < y1 - EPS;
  const point = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const split: Point[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dx = b[0] - a[0], dy = b[1] - a[1];
    const cuts: number[] = [];
    if (Math.abs(dx) > EPS) for (const x of [x0, x1]) {
      const t = (x - a[0]) / dx, y = a[1] + dy * t;
      if (t > EPS && t < 1 - EPS && y >= y0 - EPS && y <= y1 + EPS) cuts.push(t);
    }
    if (Math.abs(dy) > EPS) for (const y of [y0, y1]) {
      const t = (y - a[1]) / dy, x = a[0] + dx * t;
      if (t > EPS && t < 1 - EPS && x >= x0 - EPS && x <= x1 + EPS) cuts.push(t);
    }
    for (const t of cuts.sort((a, b) => a - b)) split.push(point(a, b, t));
    split.push(b);
  }
  const blocked = (i: number) => i + 1 < split.length && inside(point(split[i], split[i + 1], .5));
  if (!split.some((_, i) => blocked(i))) return path;
  const w = x1 - x0, h = y1 - y0, perimeter = 2 * (w + h);
  const corners: [number, Point][] = [[0, [x0, y0]], [w, [x1, y0]], [w + h, [x1, y1]], [2 * w + h, [x0, y1]]];
  const odometer = ([x, y]: Point) =>
    Math.abs(y - y0) < EPS ? x - x0 :
    Math.abs(x - x1) < EPS ? w + y - y0 :
    Math.abs(y - y1) < EPS ? w + h + x1 - x : perimeter - y + y0;
  const forward = (a: number, b: number) => (b - a + perimeter) % perimeter;
  const routeAround = (a: Point, b: Point): Point[] => {
    const ad = odometer(a), bd = odometer(b);
    const length = forward(ad, bd), cw = length <= perimeter / 2;
    const progress = (n: number) => cw ? forward(ad, n) : forward(n, ad);
    return corners.map(([d, p]) => ({ t: progress(d), p })).filter(({ t }) => t > EPS && t < (cw ? length : perimeter - length) - EPS)
      .sort((a, b) => a.t - b.t).map(({ p }) => p);
  };
  const out: Point[] = [];
  const add = (p: Point) => {
    const q = out.at(-1);
    if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > EPS) out.push(p);
  };
  if (!inside(split[0])) add(split[0]);
  for (let i = 0; i < split.length - 1;) {
    if (!blocked(i)) { add(split[++i]); continue; }
    const a = split[i];
    while (blocked(i)) i++;
    const b = split[i];
    if (!inside(a) && !inside(b)) for (const corner of routeAround(a, b)) add(corner);
    if (!inside(b)) add(b);
  }
  return out;
}

export function keepShoppingAccessOutside(source: number[], width: number, buildings: readonly Bounds[]): number[] {
  if (source.length < 4 || !buildings.length) return source;
  let path: Point[] | undefined;
  const margin = width * .55 + 1.15; // actual pavement, shoulder and small facade details
  for (const b of buildings) {
    const r = { from: b.from - margin, to: b.to + margin, lat0: b.lat0 - margin, lat1: b.lat1 + margin };
    let minS = Infinity, maxS = -Infinity, minL = Infinity, maxL = -Infinity;
    for (let i = 0; i < source.length; i += 2) {
      minS = Math.min(minS, source[i]); maxS = Math.max(maxS, source[i]);
      minL = Math.min(minL, source[i + 1]); maxL = Math.max(maxL, source[i + 1]);
    }
    if (!path && (maxS <= r.from || minS >= r.to || maxL <= r.lat0 || minL >= r.lat1)) continue;
    path ??= Array.from({ length: source.length / 2 }, (_, i) => [source[i * 2], source[i * 2 + 1]]);
    if (path.length < 2) break;
    path = detour(path, r);
  }
  return path ? path.flatMap(([s, l]) => [s, l]) : source;
}
