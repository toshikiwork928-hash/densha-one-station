// npx esbuild scripts/verify-pilot-lighting.ts --bundle --platform=node --format=esm --outfile=/tmp/verify-pilot-lighting.mjs && node /tmp/verify-pilot-lighting.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPilotLighting } from '../src/env/pilot-lighting';
import { createLook, computeLook } from '../src/env/look';
import { createPrecip } from '../src/env/precip';
import { createShadows } from '../src/env/shadows';
import { qualitySpec, TIMES, WEATHERS } from '../src/env/settings';

const scene = new THREE.Scene();
const rail = new THREE.MeshStandardMaterial({ name: 'running-rails' });
const signal = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
const signalShader = signal.onBeforeCompile;
scene.add(new THREE.Mesh(new THREE.BoxGeometry(), rail), new THREE.Mesh(new THREE.BoxGeometry(), signal));
const pilot = createPilotLighting(scene);
const shader = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as any;
rail.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
assert.ok(shader.fragmentShader.includes('outgoingLight += railSky'));
assert.equal(signal.onBeforeCompile, signalShader);
for (const timeOfDay of TIMES) for (const weather of WEATHERS) {
  const base = computeLook({ timeOfDay, weather, intensity: .85 }, createLook());
  const snapshot = JSON.stringify(base);
  assert.equal(pilot.apply(base, 1), base);
  pilot.setEnabled(true);
  const next = pilot.apply(base, 1);
  if (weather === 'clear' && ['evening', 'night'].includes(timeOfDay)) {
    assert.notEqual(next.hemiSky.getHex(), base.hemiSky.getHex());
    assert.notEqual(pilot.skyPower, .55);
  }
  assert.equal(next.horizon.getHex(), base.horizon.getHex());
  for (const k of ['fogNear', 'fogFar', 'exposure', 'headlight', 'lamps', 'night'] as const) assert.ok(Math.abs(next[k] - base[k]) < 1e-10);
  assert.equal(JSON.stringify(base), snapshot);
  assert.ok(shader.uniforms.railSky.value.r > 0);
  pilot.apply(base, 0);
  assert.equal(shader.uniforms.railSky.value.r, 0);
  pilot.setEnabled(false);
  assert.equal(pilot.apply(base, 1), base);
  assert.equal(pilot.skyPower, .55);
}

let scans = 0, passes = 0, releases = 0;
const traverse = scene.traverse.bind(scene);
scene.traverse = cb => { scans++; traverse(cb); };
let target: THREE.WebGLRenderTarget | null = null;
const seen = new Set<THREE.WebGLRenderTarget>();
const renderer = {
  shadowMap: {}, getRenderTarget: () => target, clear() {}, render() { passes++; },
  setRenderTarget(rt: THREE.WebGLRenderTarget | null) {
    target = rt;
    if (rt && !seen.has(rt)) { seen.add(rt); rt.addEventListener('dispose', () => releases++); }
  },
} as unknown as THREE.WebGLRenderer;
const sun = new THREE.DirectionalLight();
const shadows = createShadows(renderer, scene, sun);
for (const quality of ['low', 'mid', 'high'] as const) {
  const q = qualitySpec(quality, true);
  shadows.configure(q.shadows, q.shadowSize, q.castBudget);
  for (let i = 0; i < 10; i++) shadows.tagScene();
  assert.equal(q.pixelRatio, 1);
  assert.equal(scans, 0);
}
const focus = new THREE.Vector3(3, 4, 5);
shadows.update(focus, new THREE.Vector3(0, 1, 0));
assert.deepEqual(sun.target.position, focus);
assert.deepEqual(sun.position, new THREE.Vector3(3, 264, 5));
shadows.configure(true, 1024, 120000);
assert.equal(scans, 1);
assert.ok(scene.children[0].castShadow);
sun.shadow.map = new THREE.WebGLRenderTarget(1024, 1024);
let shadowReleased = false;
sun.shadow.map.addEventListener('dispose', () => { shadowReleased = true; });
shadows.configure(false, 0, 0);
assert.ok(shadowReleased);
shadows.configure(true, 1024, 120000);
assert.equal(scans, 2);

const precip = createPrecip(scene, renderer);
const rain = scene.getObjectByName('env-rain') as THREE.LineSegments;
const snow = scene.getObjectByName('env-snow') as THREE.Points;
function bytes() {
  return [rain, snow].flatMap(o => Object.values(o.geometry.attributes))
    .reduce((total, a) => total + a.array.byteLength, 0);
}
const frame = (r: number, s: number, dt = 1 / 60) => precip.update(dt, focus, focus, r, s, 1, 1);
for (const quality of ['low', 'mid', 'high'] as const) {
  const q = qualitySpec(quality, true);
  precip.configure(q.rain, q.snow); frame(0, 0);
  assert.equal(bytes(), 0);
  const prev = passes;
  frame(1, 0);
  assert.equal(bytes(), q.rain * 40);
  assert.equal(rain.geometry.drawRange.count, q.rain * 2);
  frame(.5, .5);
  assert.equal(bytes(), q.rain * 40 + q.snow * 16);
  frame(0, 1);
  assert.equal(snow.geometry.drawRange.count, q.snow);
  assert.equal(passes - prev, 1);
  const rainGeometry = rain.geometry;
  frame(0, 0, 3); frame(1, 0);
  assert.equal(rain.geometry, rainGeometry);
  frame(0, 0, 9);
  assert.equal(bytes(), 0);
  console.log(quality, 'dry particle buffer bytes:', q.rain * 40 + q.snow * 16, '→', bytes());
}
assert.equal(releases, 3);
console.log('OK: lighting toggles, 16 weather/time combinations, shadow state and precipitation lifecycle');
