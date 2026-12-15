// Real emitted roads, crossing surfaces and parking at the 10:00:35 Southern view.
// esbuild scripts/verify-wakayama-streets.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/verify-wakayama-streets.mjs
import assert from 'node:assert/strict';
import { Mesh, Matrix4, PerspectiveCamera, Scene, Vector3 } from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { misakiWakayamako } from '../src/route/routes/misaki-wakayamako';
import { GeoBatch, P } from '../src/world/batch';
import { buildCrossings } from '../src/world/crossings';
import { crossingSpans } from '../src/world/crossing-roads';
import { CROSSING_END, STREET } from '../src/world/road-profile';
import { observeReservedRoad, releaseRoadVerge } from '../src/world/road-verge';
import { getTerrain } from '../src/world/terrain';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildTown } from '../src/world/town-jp';
import { sectionFrame } from '../src/world/section-frame';
import { RoadSurface } from './road-clearance-qa';

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

async function test(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene();
  const ctx = { route, track, scene, events: new EventBus(), camera: new PerspectiveCamera(), rng: createRng(),
    light: { night: 0, tunnel: 0 } } as GameContext;
  await loadOsmFor(route);
  const { mapS, mapL, rev } = sectionFrame(misakiWakayamako, route)!;
  const point = (s: number, l: number) => track.at(mapS(s), mapL(l), 0);
  const center = point(12076, 79), road = new RoadSurface(), mat = new RoadSurface();
  const stripes: Matrix4[] = [], cars: Matrix4[] = [], paths: Vector3[][] = [];
  const distance = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
  const detach = observeReservedRoad(ctx, (ps, width) => {
    if (width < 4.9 || width > 6 || ps.some(p => p.y === undefined)) return;
    const path = ps.map(p => new Vector3(p.x, p.y, p.z));
    if (path.some(p => distance(p, center) < 150)) paths.push(path);
  });
  const add = GeoBatch.prototype.add, tris = GeoBatch.prototype.addTris;
  GeoBatch.prototype.add = function (...args) {
    const [,part,m,color] = args;
    if ((part === P.plane && color === 0x505356 && this.parent) || (part === P.box && color === 0xe5e4d9)) {
      const x = this.parent ? this.parent.clone() : m.clone();
      if (distance(new Vector3().setFromMatrixPosition(x), center) < 65) (part === P.box ? stripes : cars).push(x);
    }
    add.apply(this, args);
  };
  GeoBatch.prototype.addTris = function (...args) {
    if (args[2] === STREET || args[2] === 0x888780) road.add(args[1]);
    tris.apply(this, args);
  };
  let approaches;
  try {
    approaches = buildTown(ctx).approaches;
  } finally {
    detach(); GeoBatch.prototype.add = add; GeoBatch.prototype.addTris = tris;
  }
  buildCrossings(ctx, {} as import('../src/world/oncoming').OncomingSystem, approaches);
  scene.traverse(mesh => {
    if (!(mesh instanceof Mesh) || Array.isArray(mesh.material)) return;
    const target = mesh.material.name === 'crossing-road' ? road : mesh.material.color?.getHex() === 0x3a3a3a ? mat : undefined;
    if (target) target.add((mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).attributes.position.array);
  });
  const gates = crossingSpans(ctx).filter(g => /mw120(43|59)$/.test(g.c.id));
  assert.equal(gates.length, 2);
  const T = getTerrain(ctx), reaches: number[] = [];
  for (const {c,lo,hi} of gates) {
    assert.deepEqual(approaches?.get(c.id), [true,true], c.id);
    assert.equal(rev ? hi : lo, mapL(-17.8));
    const y = T.groundY(c.s);
    for (const l of [-17.8, 0, 4]) {
      const p = track.at(c.s, mapL(l), 0); p.y = T.trackY(c.s)+.375;
      assert.notEqual(mat.at(p, .02), undefined, c.id+' no crossing mat at '+l);
    }
    const start = lo-CROSSING_END, end = hi+CROSSING_END;
    for (let l = start; l < end; l += .25) {
      const p = track.at(c.s,l,0); p.y = y+.09;
      assert.notEqual(road.at(p,.85), undefined, c.id+' pavement gap at '+l);
    }
    for (const l of [start,end]) {
      const p = track.at(c.s,l,0);
      const path = paths.find(q => Math.min(distance(p,q[0]),distance(p,q.at(-1)!)) < .15);
      assert(path, c.id+' lacks an emitted approach at '+l);
      const reach = Math.max(...path.map(q => distance(q,p)));
      assert(reach > 35, c.id+' short stub: '+reach);
      reaches.push(Math.round(reach));
    }
  }
  // Southern 10:01:04: follow the actual underpass from one public street to the other,
  // including the section hidden under the tracks and JR approach. No daylight-only test.
  const guard = T.underpasses?.list.find(u => Math.abs(u.s - mapS(11757.8)) < .01);
  assert(guard, 'missing Kinokawa approach');
  let samples = 0;
  for (let i=1; i<guard.pts.length; i++) {
    const [a,b] = guard.pts[i-1], ds = guard.pts[i][0]-a, dl = guard.pts[i][1]-b;
    const len = Math.hypot(ds,dl), n = Math.ceil(len*2);
    for (let j=0; j<n; j++) for (const offset of [-1.1,0,1.1]) {
      const u = (j+.5)/n, s = a + ds*u + offset*dl/len, l = b + dl*u - offset*ds/len;
      const v = track.at(s,l,0);
      v.y = T.dryY(s) + T.reliefY(s,l) - T.cutDepth(s,l) + .09;
      assert.notEqual(road.at(v,.25), undefined, id+' underpass pavement gap '+s+','+l);
      samples++;
    }
  }
  // Two independent traversals from the public streets into the parking aisles.
  for (const [a,b] of [[[12022.9,90],[12046.2,59.7]], [[12126,39.5],[12070.2,112.1]]]) {
    const coord = (i: number, k: number) => a[k] + (b[k]-a[k])*i/100;
    for (let i = 0; i <= 100; i++) {
      const p = point(coord(i,0),coord(i,1));
      p.y = T.groundY(mapS(coord(i,0))) + .09;
      assert.notEqual(road.at(p,.3), undefined, 'parking entrance or aisle discontinuity '+a+' step '+i);
    }
  }
  assert(cars.length >= 40 && stripes.length > cars.length * 2, 'missing parking cars, open stalls or markings');
  for (const car of cars) {
    const inverse = car.clone().invert();
    const sides = stripes.map(m => inverse.clone().multiply(m).elements);
    for (const edge of [-1.37,1.37]) assert(sides.some(m => Math.abs(m[12]-edge)<.02 &&
      Math.abs(m[14])<.02 && Math.abs(m[10])>5.1), 'vehicle misaligned with stall');
  }
  releaseRoadVerge(ctx); releaseOsmData();
  console.log(id, { reaches, samples, cars: cars.length, stripes: stripes.length });
}
for (const from of ['misaki','izumisano']) for (const dir of ['','-up']) await test(from+'-wakayamako'+dir);
