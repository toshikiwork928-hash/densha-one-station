// Bundle with esbuild --bundle --platform=node --format=esm for an operation count, or --platform=browser for WebGL.
import * as THREE from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createEnvironment } from '../src/env/environment';
import { attachPilotMotion, registerPilotRoad } from '../src/world/scenery-pilot-motion';

Object.defineProperty(globalThis, 'matchMedia', { value: () => ({ matches: true }) });
const renderer = typeof document === 'undefined' ? undefined : new THREE.WebGLRenderer({ antialias: false });
if (renderer) {
  renderer.setSize(660, 360);
  document.body.append(renderer.domElement);
}
const scene = new THREE.Scene(), env = createEnvironment(scene);
const camera = new THREE.PerspectiveCamera(58, 660 / 360, .2, 2600);
camera.position.set(0, 2.8, 0);
camera.lookAt(0, 2.8, -90);
const ctx = { route: { id: 'shiokaze' }, scene, env, events: new EventBus(), camera, renderer,
  light: { night: 0, tunnel: 0 } } as unknown as GameContext;
for (let i = -640; i <= 640; i++) {
  const z = i * 100 + 10, x = i % 2 ? 23 : -24;
  registerPilotRoad(ctx, [new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 0, z + 76)], [[z, x], [z + 76, x]], 6);
}
attachPilotMotion(ctx).setEnabled(true);
let distanceChecks = 0;
const distance = THREE.Box3.prototype.distanceToPoint;
THREE.Box3.prototype.distanceToPoint = function(p) { distanceChecks++; return distance.call(this, p); };
const render = (time: number) => {
  ctx.events.emit('frame', { time, dt: .016, state: 'run' });
  renderer?.render(scene, camera);
};
for (let i = 0; i < 8; i++) render(i * .016);
distanceChecks = 0;
const start = performance.now();
const group = scene.getObjectByName('pilot-street-life')!;
let triangles = 0, calls = 0, instances = 0;
for (let i = 0; i < 60; i++) {
  render(i * .016);
  for (const o of group.children as THREE.InstancedMesh[]) if (o.visible) {
    instances += o.count;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * o.count;
    calls++;
  }
}
renderer?.getContext().finish();
const elapsed = performance.now() - start;
const result = JSON.stringify({ distanceChecksPerFrame: distanceChecks / 60, instancesPerFrame: instances / 60,
  actorTrianglesPerFrame: triangles / 60, actorBatchesPerFrame: calls / 60, elapsedMs: +elapsed.toFixed(1) });
if (renderer) {
  const content = document.createElement('pre');
  content.textContent = result;
  document.body.append(content);
} else console.log(result);
