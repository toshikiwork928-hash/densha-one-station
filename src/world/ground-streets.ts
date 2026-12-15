// Make the visible at-grade street network before lots or roadside vegetation are placed.
// OSM ways are not render primitives: the same street may end at an arbitrary map boundary.
import { CROSSING_END } from './road-profile';
import type { crossingSpans } from './crossing-roads';
import type { Street } from './street-network';

type Gate = ReturnType<typeof crossingSpans>[number];
type End = { road: Street; head: boolean; s: number; l: number; ds: number; dl: number; locked: boolean };
type Edge = { road: Street; s: number; l: number; ds: number; dl: number; n: number };

export function stabilizeGroundStreets(
  streets: Street[], gates: Gate[], canConnect: (s: number, l: number, w: number) => boolean,
) {
  const ends: End[] = [], nearby = new Map<string, Edge[]>(), cellSize = 16;
  const counts = { joined: 0, snapped: 0, dropped: 0 };
  const key = (a: number, b: number) => a + '/' + b;
  const limit = 2.1;
  for (const road of streets) {
    const p = road.pc;
    if (p.length < 4 || road.cls === 4) continue;
    for (const head of [true, false]) {
      const i = head ? 0 : p.length - 2, j = head ? 2 : i - 2;
      const ds = p[i] - p[j], dl = p[i + 1] - p[j + 1], len = Math.hypot(ds, dl);
      if (len < .045) continue;
      const s = p[i], l = p[i + 1];
      const locked = gates.some(({c, lo, hi}) => Math.abs(c.s - s) < 2.5 &&
        Math.min(Math.abs(l - lo + CROSSING_END), Math.abs(l - hi - CROSSING_END)) < 2.5);
      ends.push({ road, head, s, l, ds: ds / len, dl: dl / len, locked });
    }
    for (let i = 2; i < p.length; i += 2) {
      const s = p[i - 2], l = p[i - 1], ds = p[i] - s, dl = p[i + 1] - l, n = ds * ds + dl * dl;
      if (n < .002) continue;
      const e = { road, s, l, ds, dl, n };
      for (let a = Math.floor(Math.min(s, s + ds) / cellSize); a <= Math.floor(Math.max(s, s + ds) / cellSize); a++)
        for (let b = Math.floor(Math.min(l, l + dl) / cellSize); b <= Math.floor(Math.max(l, l + dl) / cellSize); b++) {
          const id = key(a, b), bucket = nearby.get(id) ?? [];
          bucket.push(e); nearby.set(id, bucket);
        }
    }
  }

  const connected = new Set<Street>(), used = new Set<End>();
  const endGrid = new Map<string, End[]>();
  for (const e of ends) {
    const k = key(Math.floor(e.s / cellSize), Math.floor(e.l / cellSize)), b = endGrid.get(k) ?? [];
    b.push(e); endGrid.set(k, b);
  }
  function around<T>(s: number, l: number, grid: Map<string, T[]>) {
    const out = new Set<T>();
    for (let a = Math.floor((s - limit) / cellSize); a <= Math.floor((s + limit) / cellSize); a++)
      for (let b = Math.floor((l - limit) / cellSize); b <= Math.floor((l + limit) / cellSize); b++)
        for (const e of grid.get(key(a, b)) ?? []) out.add(e);
    return out;
  }
  function bridge(e: End, s: number, l: number) {
    for (const t of [.25, .5, .75, 1])
      if (!canConnect(e.s + (s - e.s) * t, e.l + (l - e.l) * t, Math.max(e.road.w, e.head ? e.road.first : e.road.last))) return false;
    return true;
  }
  const exact = .075;
  // Preserve true junctions and join two matching road ends only when the direction makes
  // the continuation unique. Don't bypass a three-way node or connect parallel streets.
  const pairs = new Map<End, End>();
  for (const e of ends) {
    const candidates = [...around(e.s, e.l, endGrid)].filter(f => f.road !== e.road &&
      Math.hypot(f.s - e.s, f.l - e.l) <= limit);
    const atNode = candidates.filter(f => Math.hypot(f.s - e.s, f.l - e.l) < exact);
    if (atNode.length) {
      connected.add(e.road);
      atNode.forEach(f => connected.add(f.road));
    }
    if (e.locked || atNode.length > 1) continue;
    const aligned = candidates.filter(f => {
      if (f.locked || f.road.cls !== e.road.cls || Math.abs(f.road.w - e.road.w) > .14) return false;
      const ds = f.s - e.s, dl = f.l - e.l, d = Math.hypot(ds, dl);
      return e.ds * f.ds + e.dl * f.dl < -.94 &&
        (d < exact || (ds * e.ds + dl * e.dl > d * .94 && ds * f.ds + dl * f.dl < -d * .94));
    });
    if (aligned.length === 1) pairs.set(e, aligned[0]);
  }
  const links = new Map<End, End>(), byRoad = new Map<Street, End[]>();
  for (const e of ends) {
    const two = byRoad.get(e.road) ?? []; two.push(e); byRoad.set(e.road, two);
    const f = pairs.get(e);
    if (!f || pairs.get(f) !== e || links.has(f)) continue;
    const d = Math.hypot(f.s - e.s, f.l - e.l);
    if (d >= exact && (!bridge(e, f.s, f.l) || !bridge(f, e.s, e.l))) continue;
    links.set(e, f); links.set(f, e);
    used.add(e); used.add(f);
    connected.add(e.road); connected.add(f.road); counts.joined++;
  }
  for (const e of ends) {
    if (e.locked || used.has(e)) continue;
    let target: {s: number; l: number; d: number; road: Street} | undefined;
    for (const f of around(e.s, e.l, nearby)) {
      if (f.road === e.road) continue;
      const u = ((e.s - f.s) * f.ds + (e.l - f.l) * f.dl) / f.n;
      if (u < 0 || u > 1) continue;
      const s = f.s + f.ds * u, l = f.l + f.dl * u, ds = s - e.s, dl = l - e.l, d = Math.hypot(ds, dl);
      if (d < exact) {
        connected.add(e.road); connected.add(f.road); target = undefined; break;
      }
      // Bridge only the tiny missing mouth of an unambiguous T. Don't drag a frontage
      // road laterally onto a main road or join two cul-de-sacs near a protected site.
      if (d > limit || target && d > target.d || (ds * e.ds + dl * e.dl) < .92 * d ||
          Math.abs(e.ds * f.ds + e.dl * f.dl) > .70 * Math.sqrt(f.n)) continue;
      if (bridge(e, s, l)) target = {s, l, d, road: f.road};
    }
    if (!target) continue;
    connected.add(e.road); connected.add(target.road); counts.snapped++;
    // Extend the last segment without moving its original point. Openings use this exact
    // shared coordinate later, so neither gutter nor edge stripe crosses the joined mouth.
    if (e.head) e.road.pc.unshift(target.s, target.l);
    else e.road.pc.push(target.s, target.l);
  }
  // Emit a single ribbon for a chain of equal-width links. Keep round trips as original
  // independent ways: a loop has no exterior endpoint, and joining its seam is unnecessary.
  const merged = new Map<Street, Street>(), visited = new Set<Street>();
  for (const e of ends) {
    if (links.has(e) || visited.has(e.road) || !(byRoad.get(e.road) ?? []).some(f => links.has(f))) continue;
    const points: number[] = [];
    const tailWidth = (a: End) => a.head ? a.road.first : a.road.last;
    let finish = tailWidth(e), cursor: End | undefined = e;
    while (cursor && !visited.has(cursor.road)) {
      const current: End = cursor;
      visited.add(current.road);
      const p = current.road.pc;
      const run = current.head ? p : p.reduceRight<number[]>((a, l, i) => {
        if (i % 2) a.push(p[i - 1], l);
        return a;
      }, []);
      const last = points.length;
      if (last && Math.hypot(points[last - 2] - run[0], points[last - 1] - run[1]) < exact) points.push(...run.slice(2));
      else points.push(...run);
      const other = byRoad.get(current.road)!.find(f => f.head !== current.head);
      if (!other) break;
      finish = tailWidth(other);
      cursor = links.get(other);
    }
    merged.set(e.road, { ...e.road, pc: points, first: tailWidth(e), last: finish });
  }
  const keep: Street[] = [];
  for (const road of streets) {
    if (visited.has(road)) { const m = merged.get(road); if (m) keep.push(m); continue; }
    if (!connected.has(road) && road.cls === 3 && !(byRoad.get(road) ?? []).some(e => e.locked)) {
      let length = 0;
      for (let i = 2; i < road.pc.length; i += 2) length += Math.hypot(road.pc[i] - road.pc[i-2], road.pc[i+1] - road.pc[i-1]);
      if (length < 9) { counts.dropped++; continue; }
    }
    keep.push(road);
  }
  streets.splice(0, streets.length, ...keep);
  return counts;
}
