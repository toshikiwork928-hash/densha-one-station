// 静的な街並みの生成とジオメトリを計測する。実機のFPSではない。
// npm run benchmark:roads -- --mobile kishiwada-up airport-namba-up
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

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true,
  apply: () => sink,
});
Object.assign(globalThis, { window: {}, document: { createElement: () => ({ getContext: () => sink, style: {} }) } });
const mobile = process.argv.includes('--mobile');
const routeIds = process.argv.slice(2).filter(a => a !== '--mobile');
if (mobile) Object.assign(globalThis, { matchMedia: (query: string) => ({ matches: query === '(pointer: coarse)' }) });
const rounded = (x: number) => Math.round(x * 10) / 10;
const fakeOncoming = {} as OncomingSystem; // UIや走行を進めず、描いた物だけを計測

for (const id of routeIds.length ? routeIds : Object.keys(ROUTES)) {
  assert(Object.hasOwn(ROUTES, id), 'Unknown route: ' + id);
  const route = structuredClone(ROUTES[id]), track = buildTrack(route);
  const scene = new THREE.Scene(), events = new EventBus(), camera = new THREE.PerspectiveCamera();
  const ctx = { route, track, scene, events, camera, rng: createRng(12345), light: { night: 0, tunnel: 0 } } as GameContext;
  await loadOsmFor(route);
  const start = performance.now();
  buildCoastalLandmarks(ctx);
  buildStationLandmarks(ctx);
  const town = buildTown(ctx);
  buildCrossings(ctx, fakeOncoming, town.approaches);
  const generateMs = rounded(performance.now() - start);
  const arrays = new Set<ArrayBufferLike>();
  let meshCount = 0, triangles = 0, connected = 0;
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    meshCount++;
    const { attributes, index } = o.geometry;
    assert(attributes.position?.array.every(Number.isFinite), id + ': nonfinite mesh');
    for (const attr of Object.values(attributes) as THREE.BufferAttribute[]) arrays.add(attr.array.buffer);
    if (index) arrays.add(index.array.buffer);
    if (o instanceof THREE.InstancedMesh) arrays.add(o.instanceMatrix.array.buffer);
    triangles += Math.trunc((index?.count ?? attributes.position.count) / 3) *
      (o instanceof THREE.InstancedMesh ? o.count : 1);
  });
  for (const sides of town.approaches.values()) connected += Number(sides[0]) + Number(sides[1]);
  const geometryMiB = rounded([...arrays].reduce((sum, a) => sum + a.byteLength, 0) / 2 ** 20);
  console.log(JSON.stringify({ id, mobile, generateMs, meshCount, geometryMiB, triangles, connected }));
  releaseOsmData();
}
