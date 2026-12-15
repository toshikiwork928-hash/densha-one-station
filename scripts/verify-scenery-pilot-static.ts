// 実際の沿線データと駅・高架・踏切の形状で検証。WebGLの見え方やfpsはブラウザで別途確認する。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { checkClearance, runningLines } from '../src/debug/clearance';
import { createEnvironment } from '../src/env/environment';
import { namba, nambaUp } from '../src/route/routes/namba';
import { shiokaze, shiokazeUp } from '../src/route/routes/shiokaze';
import { buildTrack } from '../src/route/track';
import { buildCrossings } from '../src/world/crossings';
import { loadOsmFor, osmSceneryFor, osmSectionsFor, releaseOsmData } from '../src/world/osm-town';
import { onPavement } from '../src/world/road-verge';
import { attachPilotMotion } from '../src/world/scenery-pilot-motion';
import { attachPilotStatic } from '../src/world/scenery-pilot-static';
import { buildStations } from '../src/world/stations';
import { buildStructures, nearestS } from '../src/world/structures';
import { buildTown } from '../src/world/town-jp';

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, {
  window: {}, document: { createElement: () => ({ getContext: () => sink, style: {} }) },
});

const layerName = 'scenery-pilot-static';
async function verify(source: typeof shiokaze) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), events = new EventBus();
  const route = structuredClone(source), track = buildTrack(route), env = createEnvironment(scene);
  const ctx = { route, track, scene, camera, events, env, light: { night: 0, tunnel: 0 }, rng: createRng(),
    state: { train: { s: route.startS }, state: 'title' } } as GameContext;
  const city = source === namba || source === nambaUp;
  await loadOsmFor(route);
  if (city) {
    assert.deepEqual(osmSectionsFor(route), ['namba']);
    const map = osmSceneryFor(route)!;
    for (let i = 1; i < route.stations.length; i++) {
      const a = route.stations[i - 1].stopS, b = route.stations[i].stopS;
      assert.ok(map.buildings.some(([s]) => a < s && s < b), '駅間に建物データあり');
      assert.ok(map.roads.some(row => (row[3] as number[]).some((s, j) => j % 2 === 0 && a < s && s < b)), '駅間に道路データあり');
    }
  }
  buildStructures(ctx); buildStations(ctx);
  const town = buildTown(ctx);
  buildCrossings(ctx, { activeSpans: () => [] } as any, town.approaches);
  ctx.rng = () => { throw new Error('景観の共有乱数を消費'); };
  const pilot = attachPilotStatic(ctx);
  const old = new Map<THREE.Mesh, { uv: unknown; map: unknown; emissiveMap: unknown }>();
  scene.traverse(o => {
    if (o instanceof THREE.Mesh) old.set(o, { uv: o.geometry.attributes.uv, map: o.material.map, emissiveMap: o.material.emissiveMap });
  });
  releaseOsmData();
  pilot.setEnabled(false);
  assert.equal(scene.getObjectByName(layerName), undefined);
  pilot.setEnabled(true);
  const root = scene.getObjectByName(layerName)!;
  const surfaces = new Set<THREE.MeshLambertMaterial>();
  const mapped = () => [...surfaces].map(m => m.map?.name);
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh) || !o.material.map?.name.startsWith('pilot-')) return;
    surfaces.add(o.material);
    const uv = o.geometry.attributes.uv;
    assert.ok(uv.array.every(Number.isFinite));
    if (o.material.name === 'utility-pole') {
      assert.ok(uv.array instanceof Uint8Array && uv.normalized);
      assert.equal(uv.count, o.geometry.attributes.position.count);
      assert.ok(uv.array.some(v => v > 245), '配電柱の軸をテクスチャ上端へ割り当てる');
    }
    if (o.material.name === 'town-envelope') {
      for (const { first, count } of o.geometry.userData.partRanges) {
        assert.ok(first >= 0 && first + count <= uv.count);
        for (let i = first; i < first + count; i++) {
          assert.ok(Number.isFinite(uv.getX(i)) && uv.getY(i) >= 0 && uv.getY(i) <= 1);
        }
      }
    }
  });
  assert.deepEqual(new Set(mapped()), new Set(['pilot-slab', 'pilot-wall', 'pilot-road', 'pilot-envelope', 'pilot-retail', 'pilot-utility']));
  assert.deepEqual(new Set([...surfaces].map(m => m.name)), new Set([
    'platform-slab', 'viaduct-concrete', 'town-pavement', ...(route.crossings?.length ? ['crossing-road'] : []), 'town-envelope', 'town-retail', 'utility-pole',
  ]));
  assert.equal([...surfaces].filter(m => m.name === 'utility-pole').length, 1, '配電柱は全チャンクで材質を共有');
  const counts: Record<string, number> = {}, hash = createHash('sha256');
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const pos = o.geometry.attributes.position;
    assert.ok(pos.array.every(Number.isFinite));
    if (o.name === 'verge') {
      const g = o.geometry;
      assert.ok(g.index && g.index.count >= 24, '草は幅4区間以上のつながった帯');
      assert.equal(pos.count % 5, 0);
      assert.equal(o.material.transparent, false);
      assert.ok(g.attributes.uv.array.every(Number.isFinite));
      for (let i = 0; i < pos.count; i++) {
        assert.ok(g.attributes.normal.getY(i) > .8, '草面の向きと傾斜');
        assert.ok(!onPavement(ctx, { x: pos.getX(i), z: pos.getZ(i) }, .25), '草を舗装に重ねない');
      }
      for (let i = 0; i < g.index.count; i += 3) {
        const a = g.index.getX(i), b = g.index.getX(i + 1), c = g.index.getX(i + 2);
        assert.ok(Math.max(a, b, c) - Math.min(a, b, c) <= 6, '離れた草地をまたがない');
        assert.ok(Math.hypot(pos.getX(a) - pos.getX(c), pos.getZ(a) - pos.getZ(c)) < 4);
      }
    }
    hash.update(pos.array);
    counts[o.name] = (counts[o.name] ?? 0) + (o.geometry.index?.count ?? pos.count) / 3;
  });
  for (const name of ['glass', 'linen', 'distribution']) assert.ok(counts[name] > 0, name);
  assert.equal(counts.tufts, undefined, '孤立した草の板を使わない');
  assert.equal(Boolean(counts.verge), !city, '地上区間だけ草地を描き、連続高架には置かない');
  let segments = 0;
  root.traverse(o => { if (o instanceof THREE.LineSegments) segments += o.geometry.attributes.position.count / 2; });
  assert.ok(segments > 0);
  console.log('配電線の線分', segments);
  assert.equal(Boolean(counts['roof-plant']), city, '都市部だけ屋上設備あり');
  const before = mapped();
  for (let i = 0; i < 3; i++) {
    pilot.setEnabled(false);
    assert.ok(!root.visible);
    for (const [mesh, state] of old) {
      assert.equal(mesh.geometry.attributes.uv, state.uv);
      assert.equal(mesh.material.map, state.map);
      assert.equal(mesh.material.emissiveMap, state.emissiveMap);
    }
    pilot.setEnabled(true);
    assert.ok(root.visible && scene.getObjectByName(layerName) === root);
    assert.deepEqual(mapped(), before);
  }
  const frame = () => events.emit('frame', { dt: 0, time: 0, state: 'title' });
  camera.position.copy(track.at(route.startS, 0, 3)); frame();
  const near = root.children.filter(o => o.visible).length;
  assert.ok(near > 0 && near < root.children.length / 4);
  camera.position.set(0, 50000, 0); frame();
  assert.ok(root.children.every(o => !o.visible));
  if (city) verifyUrbanSpans(ctx, root);
  const clearance = await checkClearance(ctx, { filter: /^scenery-pilot-static\// });
  assert.ok(clearance.tris > 0);
  assert.deepEqual(clearance.hits, []);
  console.log(route.id, counts, '近傍チャンク', near, '/', root.children.length, '建築限界の違反なし');
  return hash.digest('hex');
}

// 既存の建築限界検査の対象外になる配電線と、走行中の車・歩行者も実データで検査する。
function verifyUrbanSpans(ctx: GameContext, root: THREE.Group) {
  const { route, track, events, camera } = ctx;
  const lines = runningLines(ctx);
  const marks: { s: number; p: THREE.Vector3 }[] = [];
  for (let s = route.extent.from; s <= route.extent.to; s += 80) marks.push({ s, p: track.at(s, 0, 0) });
  const p = new THREE.Vector3();
  let minGap = Infinity, road = 0, wires = 0;
  function check(wire: boolean) {
    let best = Infinity, guess = 0;
    for (const mark of marks) {
      const d = mark.p.distanceToSquared(p);
      if (d < best) { best = d; guess = mark.s; }
    }
    const { s, lat } = nearestS(ctx, p, guess);
    if (!wire && p.y > track.trackAt(s).y - 3) return; // ホーム上の乗客は乗降試験で検査
    if (wire) wires++; else road++;
    for (const line of lines) if (s >= line.from && s <= line.to) {
      const gap = Math.abs(line.lat(s) - lat);
      minGap = Math.min(minGap, gap);
      assert.ok(gap > 4.5, route.id + '/' + line.id + ' s=' + s + ' gap=' + gap);
    }
  }
  root.traverse(o => {
    if (!(o instanceof THREE.LineSegments)) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 2) { p.fromBufferAttribute(pos, i); check(true); }
  });
  const motion = attachPilotMotion(ctx);
  motion.setEnabled(true);
  const contacts = ctx.scene.getObjectByName('pilot-contact') as THREE.InstancedMesh;
  const mat = new THREE.Matrix4();
  const sun = ctx.env.sun.intensity, hemi = ctx.env.hemi.intensity;
  let peak = 0;
  for (const { s } of marks) {
    camera.position.copy(track.pathAt(s, 0, 4));
    ctx.env.sun.intensity = sun; ctx.env.hemi.intensity = hemi;
    events.emit('frame', { time: s / 20, dt: .1, state: 'run' });
    peak = Math.max(peak, root.children.filter(c => c.visible).length);
    for (let i = 0; i < contacts.count; i++) {
      contacts.getMatrixAt(i, mat); p.setFromMatrixPosition(mat); check(false);
    }
  }
  motion.setEnabled(false);
  assert.ok(wires > 0 && road > 0 && Number.isFinite(minGap));
  assert.ok(peak < root.children.length / 4, 'カメラ近傍だけを描画');
  console.log('市街地：電線・路上の接地点、線路までの最小横距離、最大表示チャンク', { wires, road, minGap, peak });
}

await verify(namba);
await verify(nambaUp);
const first = await verify(shiokaze);
await verify(shiokazeUp);
assert.equal(await verify(shiokaze), first, '上りの再構築でも同じ配置');
