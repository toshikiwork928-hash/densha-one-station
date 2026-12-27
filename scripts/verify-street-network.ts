// npm run verify:street-network
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import type { GameContext } from '../src/core/context';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { kishiwada } from '../src/route/routes/kishiwada';
import { GeoBatch } from '../src/world/batch';
import { crossingSpans, type RoadApproaches } from '../src/world/crossing-roads';
import { buildOsmTown, loadOsmFor, osmSceneryFor, releaseOsmData, type OsmKit } from '../src/world/osm-town';
import { CROSSING_END, paveRoad } from '../src/world/road-profile';
import { onPavement, releaseRoadVerge } from '../src/world/road-verge';
import { sectionFrame } from '../src/world/section-frame';
import { linkSplitCrossings, streetOpenings, type Street } from '../src/world/street-network';

const lane = (pc: number[], cls = 3, w = 5): Street => ({ pc, w, cls, first: w, last: w });
const check = (lanes: Street[], foot = false, heightOK = true) => {
  const c = { id: 'test', s: 0, roadWidth: 6, foot };
  const map: RoadApproaches = new Map([[c.id, [false, false]]]);
  linkSplitCrossings(lanes, [{ c, lo: 0, hi: 4 }], map, () => heightOK);
  return map.get(c.id);
};
const left = () => lane([1, -36, 1, -9]), right = () => lane([0, 12, 0, 29, 0, 44]);
assert.deepEqual(check([left(), right()]), [true, true]);
const short = lane([1, 10, 1, 42]);
assert.deepEqual(check([left(), short]), [true, true]);
assert.deepEqual(short.pc, [0, 4 + CROSSING_END, 0, 17, 1, 42], '短い取付道路の折り返しを防ぐ');
assert.deepEqual(check([left(), right()], true), [false, false], '歩行者専用の踏切');
assert.deepEqual(check([left(), right()], false, false), [false, false], '高さ・敷地が不適合');
assert.deepEqual(check([left()]), [false, false], '相手のない袋小路');
assert.deepEqual(check([left(), left(), right()]), [false, false], '曖昧な進入路');
assert.deepEqual(check([left(), lane([0, 11, 0, 28], 4)]), [false, false], '歩道・構内通路');
assert.deepEqual(check([left(), lane([0, 11, 0, 28], 1, 12)]), [false, false], '幅員の異なる別の街路');
assert.deepEqual(check([left(), lane([-60, 12, 50, 12])]), [false, false], '線路と平行');
assert.deepEqual(check([left(), lane([7, 12, 7, 42])]), [false, false], '延長線が合わない');
const kink = [left(), lane([30, 10, 0, 10, 0, 19, 0, 44])];
assert.deepEqual(check(kink), [true, true]);
assert.equal(kink.length, 3);
assert.deepEqual(kink[2].pc, [30, 10, 0, 10], '角の側道を失わない');
const main = lane([0, 25, 80, 25], 2, 8), branch = lane([40, 25, 40, 70]);
const node = streetOpenings([main, branch], () => true);
assert.equal(node.get(main)?.length, 1, '丁字の片側だけ');
assert.equal(node.get(main)?.[0].side, 1);
assert.equal(node.get(branch)?.length, 2);
assert.equal(streetOpenings([main, branch], () => false).size, 0, '立体交差');
assert.equal(streetOpenings([main, lane([40, 30, 40, 74])], () => true).size, 0, '届かない枝道');
assert.equal(streetOpenings([main, lane([40, 10, 40, 70])], () => true).get(main)?.length, 2);
const b = new GeoBatch();
paveRoad(b, [new Vector3(25, 0, 0), new Vector3(25, 0, -80)], [[0, 25], [80, 25]], 8, 2, () => 0, 8, 8, node.get(main));
const { position, normal, color } = b.geometry('road')!.attributes;
let farStripe = false;
for (let i = 0; i < position.count; i += 3) {
  assert.ok(normal.getY(i) > 0);
  if (color.getX(i) < .45) continue;
  const z = [0, 1, 2].map(j => -position.getZ(i + j));
  if (Math.min(...z) <= 40 && Math.max(...z) >= 40) {
    assert.ok(position.getX(i) < 25, '枝道の前を白線が塞いでいる');
    farStripe = true;
  }
}
assert.ok(farStripe, '反対側の外側線を残す');

// 実際の描画処理に通す。建物の細部をGPUに積まず、路面の三角形は実際に受け取って検査する。
Object.assign(globalThis, { window: {} });
const none = () => {};
const checkedRoutes: string[] = [];
for (const base of Object.values(ROUTES)) {
  const route = structuredClone(base), frame = sectionFrame(kishiwada, route);
  if (!frame) continue;
  const track = buildTrack(route);
  // 空港直通の2経路では、岸和田の舗装だけを抜き出しても空港連絡橋の取付道路をシーンに載せる。
  const ctx = { route, track, scene: new Scene(), rng: createRng() } as GameContext;
  await loadOsmFor(route);
  const data = osmSceneryFor(route)!;
  const gates = crossingSpans(ctx).filter(g => [2150, 2520, 3545, 4090].some(x => Math.abs(g.c.s - frame.mapS(x)) < .1));
  assert.equal(gates.length, 4);
  const from = Math.min(...gates.map(g => g.c.s)) - 160, to = Math.max(...gates.map(g => g.c.s)) + 160;
  const near = (s: number) => s >= from && s <= to;
  const rows = data.roads.filter(r => (r[3] as number[]).some((v, i) => i % 2 === 0 && near(v)));
  const district = { ...data, roads: rows, buildings: data.buildings.filter(r => near(r[0])), highways: [] };
  const batch = { add: none, addColored: none, addTris(key: string, tri: number[]) {
    if (key === 'road') assert.ok(tri.every(Number.isFinite), route.id);
  } };
  const chunks = { at: () => batch };
  const kit = { detail: chunks, chunks, shadowChunks: chunks, kit: none, house: none, apartment: none, mansion: none, shop: none } as unknown as OsmKit;
  const { approaches } = buildOsmTown(ctx, district, kit, []);
  if (route.airportBridge) assert.ok(ctx.scene.getObjectByName('airport-road-approach'), route.id);
  for (const { c, lo, hi } of gates) {
    const tag = route.id + '/' + c.id;
    assert.deepEqual(approaches.get(c.id), [true, true], tag);
    // crossings.ts が線路上の舗装を張る前。道路だけで踏切外縁から待機車の両後輪まで続く必要がある。
    assert.ok(!onPavement(ctx, track.at(c.s, (lo + hi) / 2, 0), 0), tag + ' 線路上に道路を二重描画');
    for (const side of [-1, 1]) {
      const edge = side < 0 ? lo : hi, half = (c.roadWidth ?? 6) / 2;
      for (let d = CROSSING_END; d <= 13; d += .25) {
        for (const ds of [-half / 2, half / 2]) {
          assert.ok(onPavement(ctx, track.at(c.s + ds, edge + d * side, 0), 0), tag + ' 路面断絶');
        }
      }
    }
  }
  releaseRoadVerge(ctx);
  releaseOsmData();
  checkedRoutes.push(route.id);
  console.log(route.id, '4踏切、両側の舗装を確認');
}
// The north section now also joins Namba to Izumisano in both directions.
// Check identities as well as the number of copies of the Kishiwada district.
assert.deepEqual(checkedRoutes.sort(), [
  'kishiwada', 'kishiwada-up', 'nankai-through', 'nankai-through-up',
  'namba-kishiwada-up', 'kishiwada-namba', 'sakai-izumisano-up', 'izumisano-sakai',
  'airport-namba', 'airport-namba-up', 'namba-izumisano', 'izumisano-namba',
].sort());
