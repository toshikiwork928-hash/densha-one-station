import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shiokaze, shiokazeUp } from '../src/route/routes/shiokaze';
import { buildOsmTown, loadOsmFor, osmFor, type OsmKit } from '../src/world/osm-town';
import { buildTrack } from '../src/route/track';
import type { GameContext } from '../src/core/context';
import { sectionFrame } from '../src/world/section-frame';

// 綾園の独立した上下線・取付路。白線だけでなく、実際の舗装三角形の重なりを高さ込みで調べる。
for (const route of [shiokaze, shiokazeUp]) {
  const f = sectionFrame(shiokaze, route)!;
  const track = buildTrack(route);
  await loadOsmFor(route);
  const map = osmFor(route)!;
  type Vertex = [number, number, number];
  const triangles: [Vertex, Vertex, Vertex][] = [];
  const p = new Vector3();
  const batch = {
    add() {},
    addColored() {},
    addTris(_key: string, positions: number[], color: number) {
      if (color !== 0x505357) return;
      for (let i = 0; i < positions.length; i += 9) {
        const tri = [i, i + 3, i + 6].map(j => positions.slice(j, j + 3) as Vertex) as [Vertex, Vertex, Vertex];
        if (p.set(...tri[0]).distanceToSquared(origin) < 155 ** 2) triangles.push(tri);
      }
    },
  };
  const origin = track.at(f.mapS(2270), f.mapL(2), 0);
  const chunks = { at: () => batch };
  buildOsmTown({ route, track } as GameContext, {
    ...map, buildings: [], roads: [], areas: [], decks: [], highways: map.highways!.filter(h => h[2] === 1),
  }, { chunks, detail: chunks, shadowChunks: chunks, kit() {}, house() {}, shop() {}, apartment() {}, mansion() {} } as unknown as OsmKit, []);
  let covered = 0;
  for (let l = -85; l <= 85; l += .75) for (let s = 2190; s < 2370; s += .75) {
    const { x, z } = track.at(f.mapS(s), f.mapL(l), 0);
    const y: number[] = [];
    for (const [a, b, c] of triangles) {
      if (x < Math.min(a[0], b[0], c[0]) || x > Math.max(a[0], b[0], c[0]) ||
          z < Math.min(a[2], b[2], c[2]) || z > Math.max(a[2], b[2], c[2])) continue;
      const area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
      const u = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / area;
      const v = ((z - a[2]) * (b[0] - a[0]) - (x - a[0]) * (b[2] - a[2])) / area;
      if (u > 1e-5 && v > 1e-5 && u + v < 1 - 1e-5) y.push(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
    }
    if (y.length) covered++;
    y.sort((a, b) => a - b);
    assert(!y.some((h, i) => i && h - y[i - 1] < .45), `${route.id}: double asphalt at ${s}, ${l}`);
  }
  assert(covered > 6500, route.id + ' crossing was not drawn');
  console.log(route.id, 'independent viaduct pavement: no same-height overlaps in', covered, 'samples');
}
