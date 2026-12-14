// ヘッドレスで路面への追従・停止・旧版への復帰を検証する。描画速度の試験は別途ブラウザで行う。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createEnvironment } from '../src/env/environment';
import { attachPilotMotion, registerPilotRoad } from '../src/world/scenery-pilot-motion';

function check(id: string) {
  const scene = new THREE.Scene(), env = createEnvironment(scene);
  const events = new EventBus(), camera = new THREE.PerspectiveCamera();
  const ctx = { route: { id }, scene, camera, events, env, light: { night: 0, tunnel: 0 } } as GameContext;
  const { sun, hemi, fog } = env;
  const direct = sun.intensity, ambient = hemi.intensity, ground = hemi.groundColor.clone();
  const town = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
  const signal = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const signalKey = signal.material.customProgramCacheKey();
  town.name = 'town'; body.name = signal.name = 'body'; town.add(body); scene.add(town, signal);
  events.on('frame', () => {
    sun.intensity = direct; hemi.intensity = ambient; hemi.groundColor.copy(ground);
  });

  // 長い車道、短い生活道路、線路を横断するため通行不可の道路。
  for (const [x, end, len] of [[22, 22, 100], [-24, -24, 34], [-60, 60, 90]]) {
    registerPilotRoad(ctx, [new THREE.Vector3(x, 0, 0), new THREE.Vector3(end, .02 * len, len)], [[0, x], [len, end]], 5);
  }
  const layer = attachPilotMotion(ctx);
  assert.equal(scene.getObjectByName('pilot-street-life'), undefined);
  layer.setEnabled(true);
  const frame = (t: number, dt = .1) => events.emit('frame', { dt, time: t, state: 'run' });
  frame(0, 0);
  if (id === 'no-such-course') {
    assert.equal(scene.getObjectByName('pilot-street-life'), undefined);
    assert.equal(direct, sun.intensity);
    return;
  }
  const group = scene.getObjectByName('pilot-street-life')!;
  const lamps = group.getObjectByName('pilot-lamp') as THREE.InstancedMesh;
  const shadows = group.getObjectByName('pilot-contact') as THREE.InstancedMesh;
  const bodies = group.getObjectByName('pilot-body') as THREE.InstancedMesh;
  assert.equal(lamps.count, 4);
  assert.ok(shadows.count >= 2);
  assert.equal(group.children.length, 5);
  const before = bodies.instanceMatrix.array.slice();
  let maxStep = 0, walking = 0;
  const previous = new Float32Array(shadows.count);
  for (let i = 0; i <= 600; i++) {
    frame(i / 10, i ? .1 : 0);
    for (let j = 0; j < shadows.count; j++) {
      const mat = new THREE.Matrix4(); shadows.getMatrixAt(j, mat);
      const [x, y, z] = mat.elements.slice(12, 15);
      assert.ok(Math.abs(x) > 19 && Math.abs(x) < 27);
      assert.ok(z > 2 && z < (x < 0 ? 32 : 98));
      assert.ok(Math.abs(y - .02 * z) < .04, 'contact follows road grade');
      if (i) {
        maxStep = Math.max(maxStep, Math.abs(z - previous[j]));
        if (x < 0) walking += Math.abs(z - previous[j]);
      }
      previous[j] = z;
    }
    for (const obj of group.children as THREE.InstancedMesh[]) assert.ok(obj.count <= obj.instanceMatrix.count);
  }
  assert.ok(maxStep > .3 && maxStep < .61 && walking > 45);
  assert.notDeepEqual(bodies.instanceMatrix.array, before);
  const frozen = bodies.instanceMatrix.array.slice();
  frame(60, 0);
  assert.deepEqual(bodies.instanceMatrix.array, frozen);
  assert.ok(sun.intensity > direct && hemi.intensity < ambient);
  assert.equal(fog.near, 250); assert.equal(fog.far, 2600);
  assert.equal(signalKey, signal.material.customProgramCacheKey());
  assert.match(body.material.customProgramCacheKey(), /pilot-town-air/);
  fog.far = 220; frame(60, 0);
  assert.equal(direct, sun.intensity); assert.equal(ambient, hemi.intensity);
  fog.far = 2600; frame(60, 0);
  layer.setEnabled(false);
  assert.equal(group.visible, false);
  assert.equal(direct, sun.intensity); assert.equal(ambient, hemi.intensity);
  assert.ok(ground.equals(hemi.groundColor));
  layer.setEnabled(true); frame(60, 0);
  assert.deepEqual(bodies.instanceMatrix.array, frozen);
  camera.position.set(0, 0, 700); frame(60.1);
  assert.ok(group.children.every(o => !o.visible));
  console.log(id, '600 steps: max 0.1 s displacement', maxStep.toFixed(2), 'm; pedestrian', walking.toFixed(1), 'm');
}
for (const id of ['shiokaze', 'shiokaze-up', 'namba', 'namba-up', 'namba-kishiwada-up', 'airport-namba', 'mountain', 'no-such-course']) check(id);
