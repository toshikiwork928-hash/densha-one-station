import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { shiokaze } from '../src/route/routes/shiokaze';
import { buildOsmTown, loadOsmFor, osmFor, type OsmKit } from '../src/world/osm-town';
import { buildTrack } from '../src/route/track';
import type { GameContext } from '../src/core/context';
import { sectionFrame } from '../src/world/section-frame';

// 各コースに投影しても4本の車道が独立し、実際に南海本線を横断する。
const checked: string[] = [];
for (const route of Object.values(ROUTES)) {
  const f = sectionFrame(shiokaze, route);
  if (!f || !f.inR(2240) || !f.inR(2300)) continue;
  await loadOsmFor(route);
  const safe = osmFor(route)?.highways?.filter(h => h[2] === 1) ?? [];
  assert.deepEqual(safe.map(h => h[0]).sort(), [10, 10, 6.5, 6.5], route.id);
  for (const [, line] of safe) {
    const coords = line as number[];
    const center = f.mapL(0);
    let hit = 0;
    for (let i = 3; i < coords.length; i += 3) {
      const u = (center - coords[i - 2]) / (coords[i + 1] - coords[i - 2]);
      if (!Number.isFinite(u) || u < 0 || u >= 1) continue;
      const offset = coords[i - 1] + (coords[i + 2] - coords[i - 1]) * u;
      assert(offset >= 4, route.id);
      hit++;
    }
    assert.equal(hit, 1, route.id);
  }
  if (route.id === "shiokaze" || route.id === "shiokaze-up") {
    // 実際の描画コードに対象の道路を渡し、旧合流処理で消えた桁が復元されることも確認。
    const map = osmFor(route)!;
    const geometry = (highways: typeof safe) => {
      let pieces = 0;
      const batch = { add() {}, addColored() {}, addTris: (_key: string, _positions: unknown, color: number) => {
        if (color === 0x9fa09a) pieces++;
      } };
      const chunks = { at: () => batch };
      const ctx = { route, track: buildTrack(route) } as GameContext;
      buildOsmTown(ctx, { ...map, buildings: [], roads: [], areas: [], decks: [], highways },
        { detail: chunks, chunks, shadowChunks: chunks, kit() {}, house() {}, shop() {}, apartment() {}, mansion() {} } as unknown as OsmKit, []);
      return pieces;
    };
    const before = geometry(safe.map(h => h.slice(0, 2)));
    const after = geometry(safe);
    assert(after > before + 50, `${route.id}: ${before} -> ${after}`);
    console.log(route.id, "elevated deck segments:", before, "→", after);
  }
  checked.push(route.id);
}
assert(checked.length >= 8, checked.join(', '));
console.log('Separate Ayazono viaduct carriageways:', checked.join(', '));
