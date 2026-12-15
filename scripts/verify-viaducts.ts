import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import type { GameContext } from '../src/core/context';
import { ROUTES } from '../src/route';
import { kishiwada } from '../src/route/routes/kishiwada';
import { buildTrack } from '../src/route/track';
import { buildOsmTown, loadOsmFor, osmFor, type OsmKit } from '../src/world/osm-town';
import { P } from '../src/world/batch';
import { sectionFrame } from '../src/world/section-frame';
import { bridgeForks, resolveBridgeEnds } from '../src/world/viaduct-graph';
import { viaductClearance } from '../src/world/viaduct-clearance';
import { forkSections } from '../src/world/viaduct-profile';
import { getTerrain } from '../src/world/terrain';

type V = {x: number; z: number};
type Shape = { p: V[]; lo: number; hi: number };
const outline = (p: V[], lo: number, hi: number) => ({
  p, lo, hi, x: Math.min(...p.map(a => a.x)), z: Math.min(...p.map(a => a.z)),
  x1: Math.max(...p.map(a => a.x)), z1: Math.max(...p.map(a => a.z)),
});
type Solid = ReturnType<typeof outline>;
function overlap(a: Solid, b: Solid) {
  if (a.hi < b.lo || a.lo > b.hi || a.x1 < b.x || a.x > b.x1 || a.z1 < b.z || a.z > b.z1) return false;
  for (const p of [a.p, b.p]) for (let i = 0; i < p.length; i++) {
    const v = p[i], u = p[(i+1) % p.length];
    const project = (t: V) => (t.x - v.x) * (u.z - v.z) - (t.z - v.z) * (u.x - v.x);
    const a1 = a.p.map(project), b1 = b.p.map(project);
    if (Math.max(...a1) <= Math.min(...b1) + 1e-5 || Math.max(...b1) <= Math.min(...a1) + 1e-5) return false;
  }
  return true;
}
const contains = (t: Shape, v: V) => {
  const cross = t.p.map((q, i) => {
    const r = t.p[(i+1) % t.p.length];
    return (v.x - q.x) * (r.z - q.z) - (v.z - q.z) * (r.x - q.x);
  });
  return cross.every(v => v > 0) || cross.every(v => v < 0);
};
const footprint = (matrix: Matrix4, w: number, d: number, h: number, lift = 0) => {
  const p = [[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z]) => new Vector3(x * w / 2, 0, z * d / 2).applyMatrix4(matrix));
  return outline(p, p[0].y + lift, p[0].y + lift + h);
};

let checked = 0;
for (const route of Object.values(ROUTES)) {
  const frame = sectionFrame(kishiwada, route);
  if (!frame || !frame.inR(2737)) continue;
  await loadOsmFor(route);
  const map = osmFor(route)!;
  const { mapS, mapL } = frame;
  const track = buildTrack(route), ctx = { route, track } as GameContext;
  const T = getTerrain(ctx), center = track.at(mapS(2737), mapL(2), 0);
  const local = (q: V, dist = 175) => Math.hypot(q.x - center.x, q.z - center.z) < dist;
  const near = (s: number) => Math.abs(s - mapS(2737)) < 300;
  const highways = map.highways!.filter(row => (row[1] as number[]).some((v, i) => i % 3 === 0 && near(v)));
  const { forks, rest } = bridgeForks(highways);
  assert.equal(forks.length, 1, route.id);
  assert.equal(rest.length, 0, route.id);
  assert.deepEqual(resolveBridgeEnds(highways), highways, 'already trimmed joins must not move');
  assert.equal(bridgeForks(highways.map(row => [row[0], row[1], 1])).forks.length, 0, 'explicitly separate');
  const sections = forkSections(forks[0], track, T.dryY, s => T.trackY(s) - T.dryY(s) + 10);
  const throat = sections[0].at(-1)!, through = sections[1][0];
  for (const landing of [sections[0][0], ...sections.slice(1).map(nodes => nodes.at(-1)!)]) {
    assert(Math.abs(landing.y + .06 - T.dryY(landing.s) - .114) < .005, route.id + ' road landing');
  }
  for (const path of sections) for (let j = 1; j < path.length; j++) {
    const a = path[j-1], b = path[j];
    const slope = Math.abs(a.h - b.h) / Math.hypot(a.x - b.x, a.z - b.z);
    assert(slope < .07, route.id + ' slope ' + slope);
  }
  for (let i = 2; i <= 3; i++) {
    const branch = sections[i][0], sign = i === 2 ? -1 : 1;
    assert.equal(branch.y, through.y);
    assert.equal(throat.radius, through.radius + branch.radius * 2);
    for (const [k, n] of [['x','nx'],['z','nz']] as const) {
      assert(Math.abs(branch[k] - sign * branch[n] * branch.radius - through[k] - sign * through[n] * through.radius) < 1e-5);
    }
    assert(sections[i].at(-1)!.h < .1 && sections[i].length > 10);
  }

  // 実際の描画 API をインターセプトして、舗装面・桁下面・橋脚・下道・建物の位置を照合する。
  const deck: Solid[] = [], supports: Solid[] = [], pillars: Solid[] = [], buildings: Solid[] = [];
  const asphalt: Solid[] = [], roads: Solid[] = [];
  const batch = {
    parent: null as Matrix4 | null,
    addColored() {}, // 住宅の地表面。高架の柱・桁の検査対象外。
    add(_key: string, part: unknown, m: Matrix4, color: number) {
      if (color === 0xaeada5) {
        const h = m.elements[5], shape = footprint(m, 1, 1, h, part === P.box ? -h / 2 : 0);
        if (!local(shape.p[0])) return;
        supports.push(shape);
        if (part === P.boxB) pillars.push(shape);
      } else if (this.parent && part === P.boxB && m.elements[5] > 2) {
        const box = footprint(this.parent.clone().multiply(m), 1, 1, m.elements[5]);
        if (local(box.p[0], 210)) buildings.push(box);
      }
    },
    addTris(key: string, p: number[], color: number) {
      const ceiling = color === 0x9fa09a || color === 0x726f68;
      const lane = color === 0x505357 || color === 0x585b5d;
      if (key === 'road' || color === 0x626467 || lane || ceiling) {
        const end = ceiling ? 18 : p.length;
        for (let i = 0; i < end; i += 9) {
          const tri = [0, 3, 6].map(j => new Vector3().fromArray(p, i+j));
          if (!local(tri[0])) continue;
          const ys = tri.map(q => q.y), shape = outline(tri, Math.min(...ys), Math.max(...ys) + (ceiling ? 1.8 : 0));
          if (ceiling) deck.push(shape);
          else if (lane) asphalt.push(shape);
          else roads.push(shape);
        }
      }
    },
  };
  const chunks = { at: () => batch };
  const kit = (b: typeof batch) => b.parent;
  const record = (p: Matrix4, w: number, d: number, h: number) => {
    const box = footprint(p, w, d, h);
    if (local(box.p[0], 210)) buildings.push(box);
  };
  const nearBuilding = (p: Matrix4, w: number, d: number) => record(p, w, d, 9.8);
  buildOsmTown(ctx, { ...map, highways, buildings: map.buildings.filter(b => near(b[0])),
    roads: map.roads.filter(r => (r[3] as number[]).some((v,i) => i % 2 === 0 && near(v))),
    areas: map.areas.filter(r => (r[1] as number[]).some((v,i) => i % 2 === 0 && near(v))), decks: [] },
  { chunks, detail: chunks, shadowChunks: chunks, kit, house: nearBuilding, apartment: nearBuilding, shop: nearBuilding,
    mansion: (p: Matrix4, w: number, d: number, floors: number) => record(p, w, d, 3.2 + floors * 2.95) } as unknown as OsmKit, []);
  assert(deck.length > 90 && asphalt.length > 90 && pillars.length > 3 && roads.length > 50 && buildings.length > 30, route.id + ' ' + JSON.stringify([deck.length,asphalt.length,pillars.length,roads.length,buildings.length]));
  for (const s of [2732,2735,2741]) {
    const p = track.at(mapS(s), mapL(2), 0);
    const hits = deck.filter(t => contains(t, p));
    assert.equal(hits.length, 1, route.id + ' at ' + s);
    assert(hits[0].lo > T.trackY(mapS(s)) + 7.9);
  }
  for (const [i, a] of asphalt.entries()) for (let j = 0; j < i; j++)
    assert(!overlap(a, asphalt[j]), route.id + ' double pavement: ' + i + '/' + j);
  for (const b of buildings) {
    assert(!deck.some(d => overlap(b, d)), route.id + ' building-deck');
    assert(!supports.some(p => overlap(b, p)), route.id + ' building-support');
  }
  for (const col of pillars) {
    assert(!roads.some(q => overlap(q, col)), route.id + ' pillar on street');
    for (let i = -180; i <= 180; i++) for (const l of route.tracks) {
      const p = track.at(mapS(2737) + i, l, 0);
      assert(!col.p.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 4.5), route.id + ' rail clearance');
    }
  }
  const space = viaductClearance(track, T);
  space.add({ x: center.x, z: center.z, nx: 1, nz: 0, rw: 5, rl: 10, bottom: 8, top: 11 });
  assert(!space.obstructs(mapS(2737), mapL(2), 10, 5, .41, 3));
  assert(space.obstructs(mapS(2737), mapL(2), 10, 5, .41, 12));
  console.log(route.id, 'deck triangles', deck.length, 'columns', pillars.length, 'buildings', buildings.length, 'OK');
  checked++;
}
assert.equal(checked, 10);
