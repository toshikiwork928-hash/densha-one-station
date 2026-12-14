// 実行例: node_modules/.bin/esbuild scripts/verify-pilot-cab-station.ts --bundle --platform=node --outfile=/tmp/trim.cjs && node /tmp/trim.cjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { attachPilotCabStation, registerCabFinish, registerNameboardFinish, registerPlatformTrim } from '../src/world/scenery-pilot-cab-station';

// Nodeでは実際のピクセルは描かず、駅端の向き・共有・距離と表示切り替えを検査。
const paint = { fillRect() {}, beginPath() {}, arc() {}, fill() {}, createRadialGradient: () => ({ addColorStop() {} }) };
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => paint }) } });

for (const id of ['shiokaze', 'shiokaze-up', 'namba', 'namba-up', 'namba-kishiwada-up', 'airport-namba', 'mountain', 'no-such-course']) {
  const ctx = { route: { id }, camera: new THREE.PerspectiveCamera(), events: new EventBus() } as GameContext;
  const group = new THREE.Group();
  group.position.z = 500;
  const cab: boolean[] = [], board: boolean[] = [], replacement: boolean[] = [];
  registerCabFinish(ctx, v => cab.push(v));
  registerNameboardFinish(ctx, v => board.push(v));
  const edge = (dir: number) => ({ tactile: 2.3 * dir, white: 2.88 * dir });
  registerPlatformTrim(ctx, group, 200, [edge(-1), edge(1)]);
  registerPlatformTrim(ctx, group, 200, [edge(1)]);
  const layer = attachPilotCabStation(ctx);
  layer.setEnabled(false);
  assert.equal(group.children.length, 0);
  layer.setEnabled(true); layer.setEnabled(true);
  if (id === 'no-such-course') {
    assert.deepEqual([cab, board, group.children], [[], [], []]);
    continue;
  }
  registerCabFinish(ctx, v => replacement.push(v));
  assert.equal(group.children.length, 2);
  const [island, side] = group.children.map(g => g.children[0] as THREE.Mesh);
  assert.equal(island.material, side.material);
  assert.equal(island.geometry.index?.count, 24); assert.equal(side.geometry.index?.count, 12);
  assert.equal(island.geometry.attributes.normal.getY(0), 1);
  const frame = (z: number) => {
    ctx.camera.position.z = z; ctx.events.emit('frame', { dt: 1 / 30, time: 0, state: 'title' });
  };
  frame(0); assert.equal(island.parent?.visible, false);
  frame(500); assert.equal(island.parent?.visible, true);
  layer.setEnabled(false); frame(500); assert.equal(island.visible, false);
  layer.setEnabled(true); assert.equal(group.children.length, 2); assert.equal(island.visible, true);
  assert.deepEqual(cab, [true]); assert.deepEqual(board, [true, false, true]); assert.deepEqual(replacement, board);
}
console.log('駅端の面方向・共有・距離、車種変更、両方向・通し・山岳線と未登録路線の切替を確認');
