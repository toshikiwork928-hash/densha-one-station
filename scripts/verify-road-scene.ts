// CPU audit of the production town builders. See --help; intentionally separate from
// FPS, screenshot, terrain/texture QA and actual road graph connectivity.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { hamaderaFrame, fieldAnchor } from '../src/world/field/placement';
import { Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { GeoBatch, M, P } from '../src/world/batch';
import { buildCrossings } from '../src/world/crossings';
import { crossingSpans } from '../src/world/crossing-roads';
import { CROSSING_END } from '../src/world/road-profile';
import { observeReservedRoad, releaseRoadVerge } from '../src/world/road-verge';
import { getTerrain } from '../src/world/terrain';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { buildTown } from '../src/world/town-jp';
import { BASE_BOX, RoadClearance, roadProbes, RoadSurface, UNIT_BOX, type Probe } from './road-clearance-qa';

function fixtures() {
  const path = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 38 }];
  const probes = [...roadProbes(path, 6, 'crossing through first junction')];
  const deck = new RoadClearance(), blocker = new RoadClearance(), pavement = new RoadSurface();
  deck.addSolid(M(0, 6, 26, 0, 28, 2, 4), UNIT_BOX, 'high overpass');
  blocker.addSolid(M(0, 0, 26, Math.PI / 16, 7, 5, 4), BASE_BOX, 'house');
  blocker.addSolid(M(0, 0, 5, 0, 5, .1, 5), BASE_BOX, 'surface detail');
  const strip = (lo: number, hi: number) => pavement.add([-3, 0, lo, 3, 0, lo, -3, 0, hi, -3, 0, hi, 3, 0, lo, 3, 0, hi]);
  strip(0, 16); strip(18, 38);
  assert(probes.slice(0, 20).every(p => !blocker.find(p)), 'crossing itself is clear');
  assert(probes.some(p => p.z > 13 && blocker.find(p)?.blocker === 'house'), 'far junction house is detected');
  assert(probes.every(p => !deck.find(p)), 'overpass maintains road clearance');
  assert(probes.some(p => pavement.at(p, .4) === undefined), 'a gap in emitted pavement is detected');
  strip(16, 18);
  assert(probes.every(p => pavement.at(p, .4) === 0), 'connected visible pavement is covered');
  const wall = new RoadClearance();
  wall.addSolid(M(0, 0, 22, Math.PI / 2, .3, 1.5, 5), BASE_BOX, 'wall');
  assert.equal(wall.find({ x: 0, y: 0, z: 22, label: 'crossing' })?.blocker, 'wall');
  console.log('Fixtures: clear overpass, far junction blockage, low detail allowance, wall and pavement gap OK');
}

const knownRoadColors = new Set([0x666764, 0x606265, 0x505357, 0x888780, 0xcac9bd, 0xd4d1c5, 0x626467, 0x585b5d, 0xd5d3c9, 0xc8c7ba]);
const cube = new Matrix4(), vec = new Vector3();
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
const chrome = { innerWidth: 1080, innerHeight: 850, devicePixelRatio: 1 };
Object.assign(globalThis, { window: chrome, location: { search: process.env.SCENERY_QUERY ?? '?pilot=tadaoka' },
  // Three's ImageLoader requires an image target even without an active WebGL context.
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

async function run(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene(), events = new EventBus();
  const ctx = { route, track, scene, events, camera: new PerspectiveCamera(), rng: createRng(), light: { night: 0, tunnel: 0 } } as GameContext;
  const clearance = new RoadClearance(), road = new RoadSurface(), median = new RoadSurface();
  const spans: { path: Vector3[]; width: number; label: string }[] = [];
  const todo: Probe[] = [];
  const reserved: typeof spans = [];
  const detach = observeReservedRoad(ctx, (points, width) => {
    if (!points.every(p => Number.isFinite(p.y))) return;
    reserved.push({ path: points.map(p => new Vector3(p.x, p.y!, p.z)), width, label: 'reserved roadway' });
  });
  const originalAdd = GeoBatch.prototype.add, originalTris = GeoBatch.prototype.addTris;
  const colors = new Set<number>();
  let layer = 'town', captured = 0;
  await loadOsmFor(route);
  // Optional second pass. Use the same local frame and parcel exclusion as a
  // successful runtime load. The default still tests the fallback separately.
  const frame = args.includes('--field-probes') && fieldAnchor(route);
  if (frame) hamaderaFrame.set(route, frame);
  const origin = frame && track.at(frame.s, 2, 0);
  const basis = frame && track.trackAt(frame.s);
  const samples: number[][] = [];
  function sample(p: Probe, y: number) {
    if (!frame || !origin || !basis) return;
    const dx = (p.x - origin.x) * frame.sign, dz = (p.z - origin.z) * frame.sign;
    const x = dx * basis.rx + dz * basis.rz, z = dz * basis.rx - dx * basis.rz;
    if (Math.abs(x) < 60 && z < 422 && z > -755) samples.push([x, y - origin.y, z]);
  }
  GeoBatch.prototype.add = function (...args: Parameters<GeoBatch['add']>) {
    const [key, part, matrix, color, , tag] = args;
    const box = part === P.boxB ? BASE_BOX : [P.box, P.cyl, P.cyl6].includes(part) ? UNIT_BOX : undefined;
    if (key === 'body' && box) {
      const m = this.parent ? cube.multiplyMatrices(this.parent, matrix) : matrix;
      clearance.addSolid(m, box, `${layer}/${tag ?? (typeof color === 'number' ? color.toString(16) : 'solid')}`, part === P.cyl || part === P.cyl6);
    }
    originalAdd.apply(this, args);
  };
  GeoBatch.prototype.addTris = function (...args: Parameters<GeoBatch['addTris']>) {
    const [key, verts, color] = args;
    if (key === 'body' && color === 0xb4b6ad) median.add(verts); // raised central divider, not a lane
    if (typeof color === 'number' && knownRoadColors.has(color)) {
      road.add(verts);
      colors.add(color);
      if (knownRoadColors.has(color) && color !== 0x888780 && color !== 0xcac9bd && color !== 0xd4d1c5 && color !== 0xd5d3c9 && color !== 0xc8c7ba) {
        // Test the complete visible ribbon with a 1 m sample net; ignore the outside
        // 20% at either side where painted edges and intended property access may abut.
        for (let i = 0; i + 17 < verts.length; i += 18) {
          const a = vec.fromArray(verts, i).clone(), b = vec.fromArray(verts, i + 3).clone();
          const c = vec.fromArray(verts, i + 6).clone(), d = vec.fromArray(verts, i + 15).clone();
          if (a.distanceTo(c) < .75 || b.distanceTo(d) < .75) continue;
          const centers = [a.clone().lerp(c, .5), b.clone().lerp(d, .5)];
          const width = Math.min(a.distanceTo(c), b.distanceTo(d));
          todo.push(...roadProbes(centers, width, `asphalt ${color.toString(16)}`));
          captured++;
        }
      }
    }
    originalTris.apply(this, args);
  };
  let approaches: ReturnType<typeof buildTown>['approaches'];
  try {
    layer = 'coastal landmarks'; buildCoastalLandmarks(ctx);
    layer = 'station landmarks'; buildStationLandmarks(ctx);
    layer = 'town'; approaches = buildTown(ctx).approaches;
    // Query the exact crossing mesh, excluding transient waiting cars and barriers.
    GeoBatch.prototype.add = originalAdd;
    GeoBatch.prototype.addTris = originalTris;
    detach();
    buildCrossings(ctx, {} as import('../src/world/oncoming').OncomingSystem, approaches);
    scene.traverse(obj => {
      if (obj.type !== 'Mesh') return;
      const mesh = obj as import('three').Mesh;
      if (Array.isArray(mesh.material) || mesh.material.name !== 'crossing-road') return;
      const g = mesh.geometry, p = g.attributes.position;
      road.add(g.index ? g.toNonIndexed().attributes.position.array : p.array);
    });
    const T = getTerrain(ctx);
    const nearEnds: { end: Vector3; label: string }[] = [];
    for (const { c, lo, hi } of crossingSpans(ctx)) {
      if (c.foot || !approaches?.get(c.id)?.every(Boolean)) continue;
      const path = [track.at(c.s, lo - CROSSING_END - .025, 0), track.at(c.s, hi + CROSSING_END + .025, 0)];
      for (const p of path) p.y = T.groundY(c.s) + .085;
      spans.push({ path, width: c.roadWidth ?? 6, label: c.id });
      nearEnds.push(...path.map(end => ({ end, label: c.id })));
    }
    const distanceXZ = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
    const approachesByCrossing = new Set<string>();
    // Expand the check to the actual linked streets, in both directions. A direct
    // approach is followed across adjacent aligned centerline segments by probing
    // the entire reserved path, rather than stopping 13 m beyond the track.
    for (const span of reserved) {
      const a = span.path[0], b = span.path.at(-1)!;
      const near = nearEnds.filter(e => Math.min(distanceXZ(a, e.end), distanceXZ(b, e.end)) < .25);
      if (near.length) {
        for (const e of near) approachesByCrossing.add(e.label + ':' + e.end.x.toFixed(1) + ':' + e.end.z.toFixed(1));
        spans.push({ ...span, label: near.map(e => e.label).join('/') + ' linked street' });
      } else if (span.width >= 8) {
        spans.push({ ...span, label: 'major/bridge path' });
      }
    }
    const holes: Probe[] = [], blocks: { point: Probe; blocker: string }[] = [];
    let checkedPaths = 0, pathProbes = 0, medianProbes = 0;
    for (const { path, width, label } of spans) {
      checkedPaths++;
      for (const p of roadProbes(path, width, label, .85)) {
        pathProbes++;
        const y = road.at(p, label === 'major/bridge path' ? .45 : .85);
        if (y === undefined) {
          // The actual divider geometry confirms this is not a missing asphalt strip.
          // Both traffic lanes in the same span are still checked.
          if (median.at({ ...p, y: p.y + .39 }, .13) !== undefined) medianProbes++;
          else holes.push(p);
        } else {
          if (frame) sample(p, y);
          const b = clearance.find({ ...p, y });
          if (b) blocks.push(b);
        }
      }
    }
    const pathBlocks = blocks.length;
    for (const p of todo) {
      const y = road.at(p, .12);
      if (y === undefined) continue; // quad tessellation, sharp turns and junction triangles can be non-quad
      if (frame) sample(p, y);
      const b = clearance.find({ ...p, y });
      if (b) blocks.push(b);
    }
    console.log(JSON.stringify({ id, crossings: nearEnds.length / 2, linkedApproachSides: approachesByCrossing.size, checkedPaths, pathProbes, pathBlocks, medianProbes, strips: captured, probes: todo.length,
      colors: [...colors].map(c => c.toString(16)), holes: holes.length, blocks: blocks.length,
      firstHoles: args.includes('--all-findings') ? holes : holes.slice(0, 3),
      firstBlocks: args.includes('--all-findings') ? blocks : blocks.slice(0, 5) }));
    if (frame) {
      assert(samples.length > 0, 'no drivable surfaces near the field model');
      writeFileSync(`node_modules/.cache/${id}-field.json`, JSON.stringify({ samples, holes, blocks }));
    }
    return holes.length + blocks.length;
  } finally {
    GeoBatch.prototype.add = originalAdd;
    GeoBatch.prototype.addTris = originalTris;
    detach();
    releaseRoadVerge(ctx);
    releaseOsmData();
    scene.traverse(o => { if (o.type === 'Mesh') (o as import('three').Mesh).geometry.dispose(); });
    scene.clear();
  }
}

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('verify-road-scene [--all-findings] [--field-probes] [--fixtures] [--strict] [--list] [...route ids]; defaults to all routes. Set SCENERY_QUERY for URL flags.');
} else if (args.includes('--list')) {
  console.log(Object.keys(ROUTES).join('\n'));
} else {
  fixtures();
  if (!args.includes('--fixtures')) {
    const ids = args.filter(a => !a.startsWith('--')), check = ids.length ? ids : Object.keys(ROUTES);
    let defects = 0;
    for (const id of check) {
      assert(id in ROUTES, `unknown route: ${id}`);
      defects += await run(id);
    }
    if (args.includes('--strict')) assert.equal(defects, 0, 'rendered road clearance defects');
  }
}
