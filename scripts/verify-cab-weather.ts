// 車種・画角に依存しないワイパー／雨雪の窓外表示を検査する。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { TrainKind } from '../src/route/types';
import { buildCabShell } from '../src/world/cab-shell';
import { createWindshield, windshieldWiperPose, WIPER_PERIOD, type WindshieldLayout } from '../src/env/windshield';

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
  // 休止位置と掃過範囲は窓の物理寸法で決まり、位相ごとに
  // 長いゴムの両端が窓の内側に収まる（アーム・ブレードを別々に描く）。
  for (let i = 0; i <= 120; i++) {
    const pose = windshieldWiperPose(layout, i / 120);
    for (const p of [pose.upper, pose.lower, pose.joint, pose.pivot]) {
      assert.ok(p.x > layout.driverX && p.x < layout.driverX + layout.driverW, kind + ' blade x');
      assert.ok(p.y > layout.driverY && p.y < layout.driverY + layout.driverH, kind + ' blade y');
    }
    assert.ok(pose.lower.y - pose.upper.y > layout.driverH * .62, kind + ' long blade across sight line');
  }
  assert.ok(Math.abs(windshieldWiperPose(layout, 0).joint.x - windshieldWiperPose(layout, .5).joint.x) > .55,
    kind + ' horizontal travel');
  for (const scale of [.5, .75, 1]) {
    shield.setScale(scale);
    for (const [wet, flakes] of [[.8, 0], [0, .8]]) {
      shield.reset(wet ? 'rain' : 'snow');
      calls.rect = []; calls.clip = []; calls.lineTo = [];
      const before = shield.pose, oldVersion = shield.texture.version;
      assert.equal(shield.update(.22, wet, flakes, 20, true, .7), true);
      assert.ok(weather.visible && shield.texture.version > oldVersion);
      // 実際の描画の終点を照合。雨だけでなく雪でも visible=true の
      // 非対称な複数位相で画面側へ貼るテクスチャが更新されること。
      const W = shield.texture.image.width, H = shield.texture.image.height;
      const rect = calls.rect.at(-1)!.map(Number);
      assert.equal(calls.clip.length, 1);
      const clipExpected = [layout.driverX / layout.width * W, layout.driverY / layout.height * H,
         layout.driverW / layout.width * W, layout.driverH / layout.height * H];
      rect.forEach((n, i) => assert.ok(Math.abs(n - clipExpected[i]) < 1e-7));
      assert.ok(rect[0] >= 0 && rect[0]+rect[2] <= W && rect[1]+rect[3] <= H, kind + ' driver clipping');
      const upper = shield.pose.upper;
      assert.notDeepEqual(shield.pose, before);
      const lastLine = calls.lineTo.at(-2)!.map(Number);
      assert.ok(Math.abs(lastLine[0] - upper.x / layout.width * W) < 1e-6);
      assert.ok(Math.abs(lastLine[1] - upper.y / layout.height * H) < 1e-6);
      const oldPose = shield.pose;
      calls.lineTo = [];
      assert.equal(shield.update(.31, wet, flakes, 20, true, .7), true);
      assert.notDeepEqual(shield.pose, oldPose, kind + ' second visible pose');
      const secondLine = calls.lineTo.at(-2)!.map(Number);
      assert.notDeepEqual(lastLine, secondLine, kind + ' actual canvas stroke moves');
      assert.equal(shield.toggleWiper(), false);
      // 刻み幅と位相が違っていても停止位置を飛び越さない。
      for (let j = 0; j < 40; j++) shield.update(.047, wet, flakes, 0, true, .7);
      assert.equal(shield.pose.phase, 0, kind + ' park reliably');
      const parked = shield.pose;
      shield.update(.27, wet, flakes, 0, true, .7);
      assert.deepEqual(shield.pose, parked, kind + ' parked unchanged');
      assert.equal(shield.toggleWiper(), true);
      shield.update(WIPER_PERIOD * .23, wet, flakes, 0, true, .7);
      assert.notDeepEqual(shield.pose, parked, kind + ' restart');
      assert.equal(shield.update(.16, wet, flakes, 20, false), false);
      assert.equal(weather.visible, false);
      assert.ok(Math.abs(W/H-layout.width/layout.height)<.01);
      for(const value of weather.geometry.attributes.uv.array) assert.ok(value >= 0 && value <= 1);
      // 同じ天候設定の通知では手動上書きを維持し、実際に変わると自動復帰する。
      shield.reset('clear');
      assert.equal(shield.wiperOn, false);
      assert.equal(shield.update(.2, 0, 0, 0, true), true);
      const dryPark = shield.pose, dryVersion = shield.texture.version;
      for (let k = 0; k < 20; k++) shield.update(.11, 0, 0, 0, true);
      assert.deepEqual(shield.pose, dryPark, kind + ' sunny parked');
      assert.equal(weather.visible, true, kind + ' parked blade remains visible');
      assert.equal(shield.texture.version, dryVersion, kind + ' no redundant dry updates');
      assert.equal(shield.toggleWiper(), true); // explicit dry manual
      shield.setWeather('clear');
      shield.update(.21, 0, 0, 0, true);
      assert.notDeepEqual(shield.pose, dryPark);
      shield.setWeather(wet ? 'rain' : 'snow');
      shield.update(.21, wet, flakes, 0, true);
      assert.equal(shield.wiperOn, true);
      assert.equal(shield.toggleWiper(), false);
      shield.setWeather(wet ? 'rain' : 'snow');
      assert.equal(shield.wiperOn, false, 'same weather preserves manual off');
      shield.setWeather(wet ? 'snow' : 'rain');
      assert.equal(shield.wiperOn, true);
      const pausePose = shield.pose;
      shield.update(0, wet, flakes, 0, true);
      assert.deepEqual(shield.pose, pausePose, 'paused phase');
      shield.update(.17, wet, flakes, 0, false);
      assert.notDeepEqual(shield.pose, pausePose, 'off-camera motion continues');
      shield.setWeather('clear');
      assert.equal(shield.wiperOn, false);
      shield.update(WIPER_PERIOD, .2, .2, 0, false);
      assert.deepEqual(shield.pose, dryPark, 'clear parks even off-camera with residual precipitation');
      shield.update(.3, .2, .2, 0, true);
      assert.deepEqual(shield.pose, dryPark, 'residual drops do not restart motor');
      shield.toggleWiper();
      shield.reset('fog');
      assert.equal(shield.wiperOn, false);
      assert.deepEqual(shield.pose, dryPark, 'new journey forgets manual override');
      assert.equal(shield.update(.3, 0, 0, 0, true), true);
      assert.deepEqual(shield.pose, dryPark, 'fog remains parked');
      total++;
    }
  }
}
console.log('OK: ' + kinds.length + ' cab shells × three quality modes × rain/snow = ' + total + ' cases');

// After WebGL has uploaded a CanvasTexture, switching window sizes or quality
// requires releasing its old immutable storage. Same-size binds never churn it.
const resizeShield=createWindshield(),sameTexture=resizeShield.texture;
let releases=0;resizeShield.texture.addEventListener('dispose',()=>releases++);
const dimensions=()=>[resizeShield.texture.image.width,resizeShield.texture.image.height];
const cases=['commuter-old','limited','commuter-7100-restored','commuter-1000','commuter-9000'] as const;
let changes=0;
for(const kind of cases){
  const root=new THREE.Group(), before=dimensions(),prev=releases;
  buildCabShell(root,kind,resizeShield);
  const weather=root.getObjectByName('cab-windshield-weather') as THREE.Mesh<THREE.ShapeGeometry,THREE.MeshBasicMaterial>;
  assert.equal(weather.material.map,sameTexture);
  const after=dimensions();
  const changed=before[0]!==after[0]||before[1]!==after[1];
  assert.equal(releases-prev,Number(changed));changes+=Number(changed);
  for(const quality of [.5,1,.75,.75,.5]){
    const old=dimensions(),prior=releases;
    resizeShield.setScale(quality);
    const now=dimensions(),newSize=old[0]!==now[0]||old[1]!==now[1];
    assert.equal(releases-prior,Number(newSize));changes+=Number(newSize);
    resizeShield.reset('clear');
    resizeShield.update(.1,0,0,0,true);
    const version=resizeShield.texture.version;
    resizeShield.update(.3,0,0,0,false);resizeShield.update(.3,0,0,0,true);
    assert.ok(resizeShield.texture.version>version);
    assert.equal(resizeShield.wiperOn,false);
  }
}
assert(changes>15);
console.log('OK: '+changes+' actual storage-size changes released old storage; same dimensions preserved');
