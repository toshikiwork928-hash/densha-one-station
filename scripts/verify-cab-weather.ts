// 車種・画角に依存しないワイパー／雨雪の窓外表示を検査する。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { TrainKind } from '../src/route/types';
import { buildCabShell } from '../src/world/cab-shell';
import { createWindshield, type WindshieldLayout } from '../src/env/windshield';

const calls: Record<string, unknown[][]> = {};
const canvasContext = new Proxy({}, {
  get(_target, key) {
    if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => ({addColorStop() {}});
    if (key === 'measureText') return () => ({width: 10});
    return (...args: unknown[]) => { (calls[String(key)] ??= []).push(args); };
  },
  set() { return true; }
});
Object.assign(globalThis, {document:{createElement:()=>({width: 0, height: 0, getContext:()=>canvasContext})}});
const kinds: TrainKind[] = ['commuter-8000','commuter-old','commuter-7100-restored','commuter-6300','commuter-new',
  'commuter-1000','commuter-9000','commuter-2000','commuter-2300',
  'southern-10000','southern-12000','limited-30000','limited'];
let total = 0;
const shield = createWindshield(), originalBind = shield.bind;
let layout!: WindshieldLayout;
shield.bind = (mesh, next) => { layout = next; originalBind(mesh, next); };
for (const kind of kinds) {
  const root = new THREE.Group(), cab = buildCabShell(root, kind, shield);
  cab.setGlassEnabled(true);
  const weather = root.getObjectByName('cab-windshield-weather') as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  const glass = root.getObjectByName('pilot-windscreen-reflection') as THREE.Mesh<THREE.ShapeGeometry>;
  assert.ok(weather && glass, kind + ' windows');
  assert.equal(weather.parent, glass.parent);
  assert.deepEqual(Array.from(weather.geometry.attributes.position.array), Array.from(glass.geometry.attributes.position.array),
    kind + ' actual window opening outline');
  assert.deepEqual(Array.from(weather.geometry.index!.array), Array.from(glass.geometry.index!.array));
  assert.ok(weather.position.z < 0 && weather.position.z < glass.position.z, kind + ' weather outside window');
  assert.equal(weather.material.depthTest, true);
  assert.equal(weather.material.depthWrite, false);
  assert.equal(weather.material.map, shield.texture);
  assert.ok(!weather.visible, kind + ' before weather');
  if (cab.parkedWiper) cab.parkedWiper.traverse(o => {
    if (o instanceof THREE.Mesh) {
      o.geometry.computeBoundingBox();
      assert.ok(o.geometry.boundingBox!.max.z < 0, kind + ' parked wiper outside glass');
    }
  });
  for (const scale of [.5, .75, 1]) {
    shield.setScale(scale);
    shield.setWiper(true);
    calls.rect = [];
    calls.clip = [];
    const oldVersion = shield.texture.version;
    assert.equal(shield.update(.22, .8, 0, 20, true, .7), true);
    assert.ok(weather.visible && shield.texture.version > oldVersion);
    // ワイパーの描画は運転席窓の矩形内。さらに窓穴形状でクリップするメッシュを使う。
    const W = shield.texture.image.width, H = shield.texture.image.height;
    const rect = calls.rect.at(-1)!.map(Number);
    assert.equal(calls.clip.length, 1);
    assert.deepEqual(rect, [layout.driverX / layout.width * W, layout.driverY / layout.height * H,
       layout.driverW / layout.width * W, layout.driverH / layout.height * H]);
    assert.ok(rect[0] >= 0 && rect[0]+rect[2] <= W && rect[1]+rect[3] <= H, kind + ' driver clipping');
    assert.equal(shield.update(.16, 0, .8, 20, false), false);
    assert.equal(weather.visible, false);
    // 画角を変更してもガラス上のテクスチャの位置と物理イメージ比は変わらない。
    assert.ok(Math.abs(W/H-layout.width/layout.height)<.01);
    for(const value of weather.geometry.attributes.uv.array) assert.ok(value >= 0 && value <= 1);
    total++;
  }
}
console.log('OK: ' + kinds.length + ' cab shells × three quality modes = ' + total + ' cases');
