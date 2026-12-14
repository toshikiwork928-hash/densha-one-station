// esbuild scripts/verify-mobile-scenery.ts --bundle --platform=node --format=esm --outfile=/tmp/mobile.mjs && node /tmp/mobile.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { fallbackTree, prepareModel, type PreparedModel } from '../src/world/assets';
import { ChunkedBatch, M, P } from '../src/world/batch';
import { buildSceneryBatches } from '../src/world/scenery-batch';

// 静的チャンク: 座標、UV、色はビット単位で同一。法線だけを丸め、各成分の誤差を検査する。
function chunk(compact: boolean) {
  const chunks = new ChunkedBatch(300, new Set(['body']), compact);
  const b = chunks.at(20);
  b.add('body', P.cyl, M(30, 2, 50, .59, 3, 4, 2, .74, .2), 0x96ab94);
  b.add('body', P.box, M(100, 0, 0), 0xabbcaf);
  b.addTris('body', [0, 1, 0, .5, 2, 1, 2, .1, .45], 0xabbacf);
  const [g] = chunks.build({ body: new THREE.MeshLambertMaterial() }, new THREE.Group());
  return (g.children[0] as THREE.Mesh).geometry.attributes;
}
const regular = chunk(false), compact = chunk(true);
for (const k of ['position', 'uv', 'color']) assert.deepEqual(regular[k].array, compact[k].array);
assert.equal(compact.normal.normalized, true);
assert.equal(compact.normal.array.byteLength * 2, regular.normal.array.byteLength);
for (let i = 0; i < regular.normal.count; i++) for (let axis = 0; axis < 3; axis++) {
  assert.ok(Math.abs(compact.normal.getComponent(i, axis) - regular.normal.getComponent(i, axis)) < .000016);
}

const original = fallbackTree(false), mobile = fallbackTree(true);
for (const key of ['position', 'normal', 'color'])
  assert.deepEqual(mobile.flat!.attributes[key].array, original.flat!.attributes[key].array);
assert.deepEqual(mobile.flat!.index!.array, original.flat!.index!.array);
assert.equal(original.lod, undefined);
assert.equal(mobile.flat!.index!.count / 3, 424);
assert.equal(mobile.lod!.index!.count / 3, 30);

function testTree(model: PreparedModel, phone: boolean) {
  const domElement = { height: 390 };
  const ctx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(58, 844 / 390),
    events: new EventBus(), renderer: { domElement } } as GameContext;
  const [batch] = buildSceneryBatches(ctx, [{ model, pl: { p: new THREE.Vector3(), yaw: 0, k: 1 } }], phone);
  const at = (distance: number) => {
    ctx.camera.position.z = distance;
    ctx.events.emit('frame', { dt: .26, time: 2, state: 'title' });
    return batch.getGeometryIdAt(0);
  };
  const full = at(100), far = at(310);
  assert.notEqual(full, far);
  assert.equal(at(190), phone ? far : full);
  assert.equal(at(139), full);
  assert.equal(at(161), full);
  assert.equal(at(181), phone ? far : full);
  domElement.height = 2300;
  assert.equal(at(205), full); // 大きく映る画面では従来どおり詳細形状を維持
  at(1401); assert.equal(batch.getVisibleAt(0), false);
  at(1351); assert.equal(batch.getVisibleAt(0), false);
  at(1349); assert.equal(batch.getVisibleAt(0), true);
  assert.equal(at(90), full);
}
testTree(mobile, true);
const asset = prepareModel(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 4, 16),
  new THREE.MeshLambertMaterial({ color: 0x52783a })), 'tree');
testTree(asset, true);
testTree(asset, false);
console.log('Mobile: identical near foliage, LOD on fallback and normal assets, normal buffer bytes halved.');
