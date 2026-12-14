// esbuild scripts/verify-building-shadows.ts --bundle --platform=node --format=esm --outfile=/tmp/shadows.mjs && node /tmp/shadows.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BUILDING_SHADOW_TRIANGLES } from '../src/env/pilot-building-shadows';
import { createPilotLighting } from '../src/env/pilot-lighting';
import { createShadows } from '../src/env/shadows';
import { qualitySpec } from '../src/env/settings';
import { GeoBatch, M, P } from '../src/world/batch';

const scene = new THREE.Scene(), town = new THREE.Group();
town.name = 'town'; scene.add(town);
const b = new GeoBatch();
const part = (x: number, tag = 'wall') => b.add('body', P.box, M(x, 3, 1, .13, 5, 6, 4), 0xffffff, undefined, tag);
// 遠い順で追加し、上限を超えても手前の家が先に残ることを確認。
for (let i = 0; i < 440; i++) part(490 + i * .2);
part(12); part(-8, 'roof'); part(3, 'window');
const [source] = b.build({ body: new THREE.MeshLambertMaterial() }, town);
const sun = new THREE.DirectionalLight();
const shadows = createShadows({ shadowMap: {} } as THREE.WebGLRenderer, scene, sun);
const pilot = createPilotLighting(scene), at = new THREE.Vector3();
const mesh = () => scene.getObjectByName('pilot-building-shadows') as THREE.Mesh<THREE.InstancedBufferGeometry>;
pilot.updateShadows(at, true);
assert.equal(mesh(), undefined);
pilot.setEnabled(true);
for (const quality of ['low', 'mid', 'high'] as const) {
  const q = qualitySpec(quality, true);
  pilot.updateShadows(at, q.shadows);
  assert.equal(mesh(), undefined);
}
shadows.configure(true, 1024, 120000);
assert.equal(source.castShadow, false);
pilot.updateShadows(at, true);
const shadow = mesh(), g = shadow.geometry, pos = g.attributes.position;
assert.ok(shadow.visible && shadow.castShadow);
assert.equal(g.instanceCount, 0);
assert.equal(g.drawRange.count, 72); // 手前の壁と屋根だけ
const v = pos.version;
pilot.updateShadows(at.setX(5), true);
assert.equal(pos.version, v);
pilot.updateShadows(at.setX(256), true);
assert.equal(shadow.visible, false);
pilot.updateShadows(at.setX(570), true);
assert.ok(shadow.visible);
assert.ok(g.drawRange.count <= BUILDING_SHADOW_TRIANGLES * 3);
assert.ok(g.drawRange.count >= (BUILDING_SHADOW_TRIANGLES - 12) * 3);
assert.equal(g.drawRange.count % 36, 0);
assert.ok(Math.abs(pos.getX(0) - 570) < 5);
shadows.tagScene(true);
assert.ok(shadow.castShadow && !source.castShadow);
pilot.setEnabled(false); assert.equal(shadow.visible, false);
pilot.setEnabled(true);
pilot.updateShadows(at, true); assert.equal(shadow.visible, true);
pilot.updateShadows(at, false); assert.equal(shadow.visible, false);
assert.equal(scene.children.filter(o => o === shadow).length, 1);
console.log('PASS: existing chunk excluded, one bounded caster, shell-only selection, movement, quality, A/B and mobile gates');
