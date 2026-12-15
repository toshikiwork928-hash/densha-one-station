// node_modules/.bin/esbuild scripts/verify-crossing-access.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=output/verify-crossing-access.mjs
// node output/verify-crossing-access.mjs
import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { DEPOT, HAGURAZAKI_RESERVED, yardBranchS } from '../src/route/routes/hagurazaki-depot';
import { izumisanoMisaki } from '../src/route/routes/izumisano-misaki';
import { buildTrack } from '../src/route/track';
import { restoreCrossingStreets } from '../src/world/crossing-access';
import { crossingSpans, type RoadApproaches } from '../src/world/crossing-roads';
import { buildCrossings } from '../src/world/crossings';
import { buildOsmTown, loadOsmFor, osmSceneryFor, releaseOsmData, type OsmKit } from '../src/world/osm-town';
import { CROSSING_END } from '../src/world/road-profile';
import { observeReservedRoad, onPavement, releaseRoadVerge } from '../src/world/road-verge';
import { sectionFrame } from '../src/world/section-frame';
import type { Street } from '../src/world/street-network';

const lane = (pc: number[], cls = 3, w = 5): Street => ({ pc, w, cls, first: w, last: w });
const no = () => false, yes = () => true;
function restore(id: string, lanes: Street[], linked: [boolean, boolean] = [false,false],
  clear: Parameters<typeof restoreCrossingStreets>[3] = yes, foot = false, lot = no) {
  const c = { id, s: 100, roadWidth: foot ? 3 : 6, foot };
  const map: RoadApproaches = new Map([[id, linked]]);
  return restoreCrossingStreets(lanes, [{ c, lo: 0, hi: 4 }], map, clear, lot);
}

// 曲がり角へ戻る道路。上り・通しのコースでも線路端と進行方向を共に反転させる。
const curb = () => lane([93.1,-27.5,92,-28,86,-43]);
for (const id of ['mw9925', 'bbamw9925', 'umw9925', 'baumw9925']) {
  const reversed = id.includes('u');
  const mirror = (p: number[]) => p.map((v, i) => !reversed ? v : (i % 2 ? 4 : 200) - v);
  const street = lane(mirror(curb().pc)), lanes = [street], linked: [boolean, boolean] = [false,false];
  assert.equal(restore(id, lanes, linked), 1);
  assert.deepEqual(linked, [!reversed, reversed]);
  assert.deepEqual(street.pc.slice(0, 4), mirror([100,-CROSSING_END,100,-17]), '待機位置を直線に');
  assert.deepEqual(street.pc.slice(-6), mirror(curb().pc), '接続先を保つ');
  assert.equal(street.first, 6);
  assert.equal(restore(id, lanes, linked), 0, '重ねて舗装しない');
  assert.equal(lanes.length, 1);
}
assert.equal(restore('other', [curb()]), 0);
assert.equal(restore('mw9925', [lane(curb().pc, 4)]), 0, '歩道に車を入れない');
assert.equal(restore('mw9925', [lane([95.5,-27.5,110,-44])]), 0, '別の生活道路');
assert.equal(restore('mw9925', [curb()], [false,false], (_, l, _hs, hl) => Math.abs(l+22) > hl), 0,
  '頂点だけでなく途中も検査する');
const stub = lane([100, 4+CROSSING_END, 100, 15.3]);
const through = lane([60,26.9,140,26.9]);
const pieces = [stub, through];
assert.equal(restore('mw4422', pieces, [false,true], no), 0);
assert.deepEqual(pieces, [stub, through], '通行できない場合は既存の道を消さない');
assert.equal(restore('mw4422', pieces, [false,true]), 1);
assert.equal(pieces[0], through);
assert.deepEqual(through.pc, [60,26.9,140,26.9]);
assert.deepEqual(pieces[1].pc.slice(-2), [100,26.9], '丁字の中央までつなぐ');
assert.equal(restore('iz13805', [], [false,false], yes, true), 0, '公園の駐車場がない');
const walk: Street[] = [];
assert.equal(restore('iz13805', walk, [false,false], yes, true, yes), 1);
assert.equal(walk[0].cls, 4);
assert.equal(walk[0].w, 3);
assert.equal(restore('iz13805', [], [false,false], yes, false, yes), 0);

// 尾崎では旧道の交点を車道の端にそろえ、淡輪では切れた平行道路を丁字で復旧。
const ozaki = [lane([100,-CROSSING_END,100,-16.6]), lane([70.6,-7.6,72.2,-10,73.8,-12.4,85,-29], 2, 9),
  lane([43.8,-42,43.8,-16.6,20,-25], 2, 9)];
assert.equal(restore('iz8721', ozaki, [true,true]), 1);
assert.deepEqual(ozaki[0].pc.slice(0,2), [73.8,-12.4]);
assert.deepEqual(ozaki[2].pc.slice(-2), [43.8,-16.6]);
const tannowa = [lane([100,-CROSSING_END,108.8,-23.4]), lane([126.1,-50.1,131,-23.4,169.3,-11.6]),
  lane([75.8,-8.7,74.8,-11.3]), lane([92.3,-7.9,92.3,-10.9,93.1,-49.2])];
assert.equal(restore('iz15779', tannowa, [true,true]), 1);
assert.deepEqual(tannowa[2].pc.slice(0,2), [92.3,-10.9]);
assert.deepEqual(tannowa.at(-1)!.pc.slice(-2), [100,-14]);

// 羽倉崎の実データ。構内の留置線と検修庫は切り詰めても編成・洗浄線を収容できること。
assert.equal(DEPOT.count, 13);
assert.ok(DEPOT.bumper - yardBranchS(DEPOT.count-1) > 8 * 21 + 120 + 4);
assert.ok(DEPOT.shedS0 > yardBranchS(DEPOT.count-1));
assert.ok(DEPOT.shedS1 < DEPOT.fenceSouth && DEPOT.bumper < DEPOT.shedS1);
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 393, innerHeight: 850, devicePixelRatio: 1 },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) },
  location: { search: '' }, matchMedia: () => ({ matches: true }) });
const noop = () => {};
const chunks = { at: () => ({ add: noop, addColored: noop, addTris: noop }) };
const kit = { detail: chunks, chunks, shadowChunks: chunks, kit: noop, house: noop, apartment: noop,
  mansion: noop, shop: noop } as unknown as OsmKit;
for (const id of ['izumisano-misaki', 'izumisano-misaki-up']) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene();
  const ctx = { route, track, scene, camera: new PerspectiveCamera(), events: new EventBus(),
    rng: createRng(), light: { night: 0, tunnel: 0 }, state: { state: 'run', train: { s: 0 } } } as GameContext;
  const frame = sectionFrame(izumisanoMisaki, route)!;
  const gates = crossingSpans(ctx);
  const { c, lo, hi } = gates.find(g => g.c.id.endsWith('iz3034'))!;
  assert.equal(c.foot ?? false, false);
  const edge = frame.rev ? hi : lo, side = frame.rev ? 1 : -1;
  const near = (s: number) => Math.abs(s-c.s) < 165;
  const start = track.at(c.s, edge+side*CROSSING_END, 0);
  const clearOfYard = frame.mapS(HAGURAZAKI_RESERVED[0].to);
  let found = 0;
  const stop = observeReservedRoad(ctx, (points, width) => {
    const atSeam = (p: typeof points[number]) => Math.hypot(p.x-start.x, p.z-start.z) < .1;
    if (!atSeam(points[0]) && !atSeam(points.at(-1)!)) return;
    ++found;
    assert.ok(width >= 8);
    const end = atSeam(points[0]) ? points.at(-1)! : points[0];
    assert.ok(Math.hypot(end.x-start.x, end.z-start.z) > 80, '検車区の奥へ通り抜ける道路');
  });
  await loadOsmFor(route);
  const data = osmSceneryFor(route)!;
  const roads = data.roads.filter(row => (row[3] as number[]).some((s,i) => i%2===0 && near(s)));
  const { approaches } = buildOsmTown(ctx, { ...data, roads, buildings: [], highways: [] }, kit, []);
  stop();
  assert.equal(found, 1, '踏切の外縁から続く道路は1本');
  assert.deepEqual(approaches.get(c.id), [true,true]);
  for (let d = CROSSING_END; d < 80; d += .5) {
    const l = edge+d*side;
    assert.ok(!onPavement(ctx, track.at(clearOfYard,l,0), 0), '検車区の保護帯');
    assert.ok(!onPavement(ctx, track.at(frame.mapS(DEPOT.fenceSouth),l,0), 0), '検車区を横断しない');
    if (d <= 13) for (const k of [-1,1])
      assert.ok(onPavement(ctx, track.at(c.s+k*(c.roadWidth ?? 6)/4,l,0), 0), '待機車両の路面');
  }
  // 実際の待機車を鳴動前と鳴動中に調べる。歩行者用には出さない。
  ctx.state.train.s = c.s-80;
  ctx.camera.position.copy(start);
  buildCrossings(ctx, { activeSpans: () => [] } as any, approaches);
  const cars = gates.flatMap(g => {
    const waiting = scene.getObjectByName('crossing-'+g.c.id)!.children.filter(x => !x.visible);
    assert.equal(waiting.length, g.c.foot ? 0 : 1, g.c.id + ' 待機車の数');
    return waiting.map(car => ({ car, gate: g.c }));
  });
  for (const { car, gate } of cars) {
    ctx.state.train.s = gate.s-80;
    ctx.events.emit('frame', { dt: .1, time: 0, state: 'run' });
    assert.ok(car.visible, gate.id + ' 鳴動中の待機車');
    if (gate !== c) continue;
    assert.ok(onPavement(ctx, car.position, 0));
    const x = track.at(c.s, edge+side*10.7, 0);
    const y = track.at(c.s, (frame.rev ? lo : hi)-side*10.7, 0);
    const d = (p: typeof x) => Math.hypot(car.position.x-p.x, car.position.z-p.z);
    assert.ok(Math.min(d(x), d(y)) < (c.roadWidth ?? 6)/2, '車体が検車区側へはみ出さない');
  }
  releaseRoadVerge(ctx);
  releaseOsmData();
  console.log(id, '羽倉崎：検車区を避けて公道まで接続。鳴動時の待機車も確認。');
}
