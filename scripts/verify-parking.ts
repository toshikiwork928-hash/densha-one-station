// ゲームと同じ線形・描画経路で全コースの駐車マスを構築し、
// 実際に出力した舗装三角形と、車輪の接地点を突き合わせる。
// node_modules/.bin/esbuild scripts/verify-parking.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=output/verify-parking.mjs
// node --expose-gc --max-old-space-size=1300 output/verify-parking.mjs --mobile [route ...]
// 一般駐車場はタイヤ4点＋白線6点、踏切車は実車両の変換後の4点。
// 走行車は実際に選んだ車線に沿い、2.5mごとの車輪位置を照合する。駅前専用車、専用駐車場は別検査。
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { buildCrossings } from '../src/world/crossings';
import type { OncomingSystem } from '../src/world/oncoming';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildTown } from '../src/world/town-jp';
import { takePilotStreets, sampleStreet, driveOffset } from '../src/world/scenery-pilot-motion';
import { GeoBatch, M } from '../src/world/batch';
import { observeParking } from '../src/world/parking-bays';
import { RoadSurface } from './road-clearance-qa';

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true,
  apply: () => sink,
});
Object.assign(globalThis, { window: {}, document: { createElement: () => ({ getContext: () => sink, style: {} }) } });
const mobile = process.argv.includes('--mobile');
const routeIds = process.argv.slice(2).filter(a => a !== '--mobile');
if (mobile) Object.assign(globalThis, { matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }) });
const order = 'misaki-wakayamako-up misaki-wakayamako izumisano-wakayamako-up izumisano-wakayamako mountain-up mountain izumisano-misaki-up izumisano-misaki shiokaze-up shiokaze izumisano-up izumisano kishiwada-up kishiwada nankai-through-up nankai-through sakai-izumisano-up izumisano-sakai namba-kishiwada-up kishiwada-namba namba-up namba airport-up airport airport-through-up airport-through airport-namba-up airport-namba sakuragaoka'.split(' ');
let violations = 0;
for (const id of routeIds.length ? routeIds : new Set([...order, ...Object.keys(ROUTES)])) {
  globalThis.gc?.();
  assert(Object.hasOwn(ROUTES, id), 'Unknown route: ' + id);
  const route = structuredClone(ROUTES[id]), track = buildTrack(route);
  const scene = new THREE.Scene(), events = new EventBus(), camera = new THREE.PerspectiveCamera();
  const ctx = { route, track, scene, events, camera, rng: createRng(12345), light: { night: 0, tunnel: 0 } } as GameContext;
  await loadOsmFor(route);
  const lot = new RoadSurface(), street = new RoadSurface(), greens = new RoadSurface();
  const landColors = new Set([0x7e9e5c,0x8aa863,0x9a9070,0xb4a888,0xa3a39b,0xb9b49e,0x56733f]);
  const colors = new Set([0x666764, 0x606265, 0x818078, 0x888780, 0xcac9bd,0x626467]);
  const addTris = GeoBatch.prototype.addTris;
  GeoBatch.prototype.addTris = function(key, vertices, color) {
    if (key === 'road' && color === 0x777c7c) lot.add(vertices);
    if (key === 'road' && typeof color === 'number' && landColors.has(color)) greens.add(vertices);
    if (typeof color === 'number' && colors.has(color)) street.add(vertices);
    addTris.call(this, key, vertices, color);
  };
  let bays = 0, cars = 0, close = 0, kinokawa = 0, offLot = 0, onStreet = 0, worst = 0;
  const positions = new Map<number, number>();
  const wheels: THREE.Vector3[] = [], markings: THREE.Vector3[] = [];
  const done = observeParking(ctx, ({s, l, rot}, occupied) => {
    bays++;
    for (const x of [-1.29,1.29]) for (const z of [-2.36,0,2.36])
      markings.push(new THREE.Vector3(x,.017,z).applyMatrix4(rot));
    if (!occupied) return;
    cars++;
    if (Math.abs(l) < 70) close++;
    if (id === 'misaki-wakayamako-up' && s > 3640 && s < 3810 && l < 0 && l > -70) kinokawa++;
    const cell = Math.floor(s/500);
    positions.set(cell, (positions.get(cell) ?? 0) + 1);
    for (const x of [-.855,.855]) for (const z of [-1.28,1.28])
      wheels.push(new THREE.Vector3(x,0,z).applyMatrix4(rot));
  });
  buildCoastalLandmarks(ctx);
  buildStationLandmarks(ctx);
  const town = buildTown(ctx);
  buildCrossings(ctx, {} as OncomingSystem, town.approaches);
  done();
  GeoBatch.prototype.addTris = addTris;
  for (const p of wheels) {
    const y = lot.at(p, .05);
    if (y === undefined) offLot++;
    else worst = Math.max(worst, Math.abs(y - p.y));
    if (street.at(p, .16) !== undefined) onStreet++;
  }
  // 上方から逆算し、駐車マスに重なる公園や草地の最上面が舗装を覆っていないことも検査。
  let covered = 0, paintedOffLot = 0;
  for (const list of [wheels,markings]) for (const p of list) {
    const above = {x:p.x,z:p.z,y:p.y+1};
    const green = greens.at(above,1.5);
    const paved = lot.at(above,1.1);
    if (paved === undefined) { if (list===markings) paintedOffLot++; continue; }
    if (green !== undefined && green >= Math.min(paved, p.y)) {
      covered++;
      if (covered<4) console.log('covered',id,p.toArray(),green,paved);
    }
  }
  let crossings = 0, offGate = 0, moving = 0, offRoute = 0, probes = 0;
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh) || o.material.name !== 'crossing-road') return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    street.add(geo.attributes.position.array);
  });
  const wheel = new THREE.Vector3();
  for (const gate of route.crossings ?? []) {
    const car = scene.getObjectByName('crossing-' + gate.id)!.getObjectByName('waiting-car');
    if (gate.foot) { assert(!car); continue; }
    assert(car, 'missing car: ' + gate.id);
    crossings++;
    car.updateWorldMatrix(true,false);
    for (const x of [-.855,.855]) for (const z of [-1.28,1.28]) {
      wheel.set(x,0,z).applyMatrix4(car.matrixWorld);
      if (street.at(wheel,.075) === undefined) {
        offGate++;
        if (offGate < 3) console.warn('gate',id, gate.id, gate.s, wheel.toArray(), street.at(wheel,2));
      }
    }
  }
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const {road, dir, car} of takePilotStreets(ctx)) {
    if (!car) continue;
    moving++;
    const lateral = dir*driveOffset(road.width), turn = dir > 0 ? 0 : Math.PI;
    const steps = Math.ceil((road.length-10)/2.5);
    // 同じ 2.5m の車軸間接線、勾配・横断勾配、車体変換を使う。両端の停止位置も検査。
    for (let i = 0; i <= steps; i++) {
      const d = 5 + (road.length-10)*i/steps;
      const slope = sampleStreet(road,d,p), start = sampleStreet(road,d-1.25,a), end = sampleStreet(road,d+1.25,b);
      a.y += lateral*start; b.y += lateral*end; b.sub(a);
      const heading = Math.atan2(b.x,b.z), pitch = -Math.atan2(b.y,Math.hypot(b.x,b.z))*dir;
      p.x += lateral * Math.cos(heading); p.z -= lateral * Math.sin(heading); p.y += lateral*slope + .004;
      const pose = M(p.x,p.y,p.z,heading+turn,1,1,1,pitch,Math.atan(slope)*dir);
      // scenery-pilot-actors のタイヤ中心 y=.297、直径=.59。
      for (const x of [-.738,.738]) for (const z of [-1.255,1.255]) {
        wheel.set(x,.002,z).applyMatrix4(pose);
        probes++;
        // 40km 先の Float32 の単位は約4mm。隣の三角形の頂点を別々に丸めた継ぎ目も調べる。
        if (street.at(wheel,.075) === undefined && ![-.002,.002].some(dx => [-.002,.002].some(dz =>
          street.at({x:wheel.x+dx,y:wheel.y,z:wheel.z+dz},.075) !== undefined))) {
          offRoute++;
          if (offRoute < 3) console.warn('drive',id, p.toArray(),d,road.width,wheel.toArray(),street.at(wheel,2));
        }
      }
    }
  }
  const arrays = new Set<ArrayBufferLike>();
  let meshCount = 0;
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    meshCount++;
    const { attributes, index } = o.geometry;
    assert(attributes.position?.array.every(Number.isFinite), id + ': nonfinite mesh');
    for (const attr of Object.values(attributes) as THREE.BufferAttribute[]) arrays.add(attr.array.buffer);
    if (index) arrays.add(index.array.buffer);
    if (o instanceof THREE.InstancedMesh) arrays.add(o.instanceMatrix.array.buffer);
  });
  const geometryMiB = Math.round([...arrays].reduce((sum, a) => sum + a.byteLength, 0) * 10 / 2 ** 20) / 10;
  console.log(JSON.stringify({ id, mobile, bays, cars, close, kinokawa, offLot, onStreet, covered, paintedOffLot, worstMM: Math.round(worst*1000), meshCount, geometryMiB, cells:positions.size, crossings, offGate, moving, probes, offRoute }));
  violations += offLot + onStreet + offGate + offRoute + covered + paintedOffLot;
  if (id === 'misaki-wakayamako-up' && kinokawa < 4) violations++;
  assert(Math.max(...positions.values()) <= 54, 'parking budget exceeded: ' + id);
  releaseOsmData();
}
assert.equal(violations, 0, 'unsupported tyres, traffic conflicts or missing Kinokawa lot');
