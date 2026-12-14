import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { createEnvironment } from '../src/env/environment';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { loadOsmFor, osmSceneryFor, osmSectionsFor, releaseOsmData } from '../src/world/osm-town';
import { attachPilotMotion } from '../src/world/scenery-pilot-motion';
import { attachPilotStatic } from '../src/world/scenery-pilot-static';
import { buildStations } from '../src/world/stations';
import { buildStructures } from '../src/world/structures';
import { buildTown } from '../src/world/town-jp';

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, {
  window: {}, document: { createElement: () => ({ getContext: () => sink, style: {} }) },
});

async function verify(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), events = new EventBus();
  const ctx = { route, track, scene, camera, events, env: createEnvironment(scene), light: { night: 0, tunnel: 0 },
    rng: createRng(), state: { train: { s: route.startS }, state: 'title' } } as GameContext;
  await loadOsmFor(route);
  const mapped = osmSceneryFor(route);
  const sections = osmSectionsFor(route);
  assert.equal(Boolean(mapped), sections.length > 0, id);
  if (mapped) assert.ok(mapped.buildings.length && mapped.roads.length, id);
  buildStructures(ctx); buildStations(ctx); buildTown(ctx);
  const detail = attachPilotStatic(ctx), motion = attachPilotMotion(ctx);
  releaseOsmData();
  for (const enabled of [true, false, true]) {
    detail.setEnabled(enabled); motion.setEnabled(enabled);
    const surfaces = scene.getObjectByName('scenery-pilot-static')!;
    const actors = scene.getObjectByName('pilot-street-life')!;
    assert.equal(surfaces.visible, enabled, id);
    assert.equal(actors.visible, enabled, id);
    if (!enabled) continue;
    for (const [i, station] of route.stations.entries()) {
      camera.position.copy(track.pathAt(station.stopS, 5, 2));
      events.emit('frame', { dt: .05, time: i, state: 'title' });
      for (const mesh of actors.children as THREE.InstancedMesh[]) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count, id);
        assert.ok(mesh.instanceMatrix.array.slice(0, mesh.count * 16).every(Number.isFinite), id);
      }
    }
    surfaces.traverse(o => {
      if (o instanceof THREE.Mesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite), id);
    });
  }
  console.log(id, sections.length ? sections.join(',') : 'procedural fallback');
}
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(ROUTES)) await verify(id);
