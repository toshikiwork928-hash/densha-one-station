// Public mobile geometry, not QA/pilot mode. Runs even on gates without any matched map way.
// Run: node_modules/.bin/esbuild scripts/audit-route-access.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=output/audit-route-access.mjs
//      node output/audit-route-access.mjs [--strict] [--fixtures] [--full] [--baseline=old.jsonl] [route ids ...] > output/new.jsonl
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { buildAirportTerminal } from '../src/world/airport-terminal';
import { isMisakiPark, buildMisakiParkStation, layout } from '../src/world/misaki-park';
import { airportLinkRoads } from '../src/world/airport-link-roads';
import { airportIslandTerrain } from '../src/world/airport-island';
import { Matrix4, Vector3, InstancedMesh, Mesh, PerspectiveCamera, Scene } from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { GeoBatch, P } from '../src/world/batch';
import { crossingSpans } from '../src/world/crossing-roads';
import { buildCrossings } from '../src/world/crossings';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { observeReservedRoad, releaseRoadVerge } from '../src/world/road-verge';
import { getTerrain } from '../src/world/terrain';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildTown } from '../src/world/town-jp';
import { RoadSurface } from './road-clearance-qa';

// 0.5 m samples, connected on edges, not corners. Follow turns, not just the gate's normal.
// The game draws ~18 m of unconnected fallback by default. Reject such orphan stubs;
// accept a road continuing 28 m out from the rail or turning 24 m along the line.
// Reachability, not car clearance: use verify-road-scene for independent obstruction checks.
function reach(probe: (along: number, depth: number) => number | undefined) {
  const row = 97, queue = [48], seen = new Uint8Array(row * 43), heights = new Float32Array(seen.length);
  const start = probe(0, 7);
  if (start === undefined) return 0;
  heights[48] = start; seen[48] = 1;
  let far = 0;
  for (let i = 0; i < queue.length; ++i) {
    const key = queue[i], along = (key % row - 48) / 2, depth = 7 + Math.floor(key / row) / 2;
    if (Math.abs(along) >= 24 || depth >= 28) return 28;
    far = Math.max(far, depth);
    for (const [k, a, d] of [[key - 1, along - .5, depth], [key + 1, along + .5, depth],
      [key + row, along, depth + .5], [key - row, along, depth - .5]]) {
      if (k < 0 || seen[k]) continue;
      const y = probe(a, d);
      if (y === undefined) { seen[k] = 1; continue; }
      if (Math.abs(y - heights[key]) > .35) continue;
      seen[k] = 1; heights[k] = y; queue.push(k);
    }
  }
  return far;
}

function fixtures() {
  const stub = (a: number, d: number) => Math.abs(a) < 2.5 && d <= 18 ? 0 : undefined;
  assert.equal(reach(stub), 18);
  assert.equal(reach((a,d) => stub(a,d) ?? (d >= 20 ? 0 : undefined)), 18, 'gap before another road');
  assert.equal(reach((a,d) => stub(a,d) ?? (d >= 15 ? 6 : undefined)), 18, 'overpass in plan view');
  assert.equal(reach((a,d) => stub(a,d) ?? (d > 15 && d < 20 ? 0 : undefined)), 28, 'T junction');
  assert.equal(reach((a,d) => Math.abs(a) < 2 ? .1 * d : undefined), 28, 'graded access');
}

const sink: any = new Proxy(() => {}, {
  get: (_, key) => key === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 393, innerHeight: 850, devicePixelRatio: 1 },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) },
  location: { search: '' }, matchMedia: () => ({ matches: true }) });

// Street, avenue, path, drains, edge lines, the custom Tadaoka network and highway links.
// Exclude parking lots, sidewalk fillers and roofs even if they overlap the end of a crossing.
const pavement = new Set([0x666764, 0x606265, 0x818078, 0x888780, 0xcac9bd, 0x626467,
  0xc8c7ba, 0x585b5d, 0x505357, 0xd4d1c5, 0xd5d3c9]);

type Point = { x:number; y?:number; z:number };
type Path = readonly Point[];

// Only the town and approach construction layer. Labels are a visual review queue, not
// assertions that an intentionally open depot, farm, river bank or yard should be built up.
function survey(ctx: GameContext, road: RoadSurface, median: RoadSurface) {
  const { track, route } = ctx, T = getTerrain(ctx);
  const paths: Path[] = [], original = GeoBatch.prototype.add;
  const blocks = new Map<number, { hash:number; buildings:number; parked:number; road:number }>();
  const index = new Map<number, {x:number; z:number; rx:number; rz:number; s:number}[]>();
  const tile = (x: number, z: number) => Math.floor(x / 64) * 65536 + Math.floor(z / 64);
  for (let s = 0; s < track.length; s += 8) {
    const p = { ...track.trackAt(s), s }, k = tile(p.x, p.z);
    if (!index.has(k)) index.set(k, []);
    index.get(k)!.push(p);
  }
  // Index by physical side, with 100 m longitudinal resolution. Ignore the railway itself.
  function block(p: Point, color: number) {
    let d = 86 ** 2, nearest;
    const key = tile(p.x, p.z);
    for (let i = -2; i <= 2; ++i) for (let j = -2; j <= 2; ++j) {
      const cell = index.get(key + 65536*i + j);
      if (!cell) continue;
      for (const a of cell) {
        const r2 = (a.x - p.x)**2 + (a.z - p.z)**2;
        if (r2 < d) { d = r2; nearest = a; }
      }
    }
    if (!nearest) return;
    const lat = (p.x - nearest.x) * nearest.rx + (p.z - nearest.z) * nearest.rz;
    if (Math.abs(lat) < 12) return;
    const bin = Math.sign(lat) * (1 + Math.floor(nearest.s / 100));
    if (!blocks.has(bin)) blocks.set(bin, { hash:0, buildings:0, parked:0, road:0 });
    const b = blocks.get(bin)!;
    const h = Math.round(p.x*10)*17 + Math.round(p.z*10)*101 + Math.round((p.y ?? 0)*10)*1031 + color;
    b.hash = (b.hash + Math.imul(h ^ (h >>> 7), 0x45d9f3b)) >>> 0;
    return b;
  }
  const world = new Matrix4(), size = new Vector3(), pos = new Vector3(), cars: Vector3[] = [];
  GeoBatch.prototype.add = function (...args: Parameters<GeoBatch['add']>) {
    const [key, part, m, color] = args;
    // Stock cars used a box body. The replacement has a custom shell and one footprint shadow.
    const shadow = part === P.plane && color === 0x505356;
    if (key === 'body' && (part === P.boxB || part === P.box || shadow)) {
      const mat = this.parent ? world.multiplyMatrices(this.parent, m) : m;
      size.setFromMatrixScale(mat);
      const car = shadow && Math.abs(size.x-1.93)<.01 && Math.abs(size.y-4.25)<.01 || Math.abs(size.x-4.3) < .01 && Math.abs(size.y-.8) < .01 && Math.abs(size.z-1.7) < .01;
      if (car || size.x >= 3 && size.y >= 2.5 && size.z >= 3) {
        pos.setFromMatrixPosition(mat);
        const b = block(pos, (typeof color === 'number' ? color : 0) + Math.round(size.x*size.y*size.z));
        if (b && car) { b.parked++; cars.push(pos.clone()); }
        else if (b) b.buildings++;
      }
    }
    if (argsFull) original.apply(this, args);
  };
  const signature = (a: Point, b: Point) => [a.x,a.z,b.x,b.z].map(v => v.toFixed(2)).join('|');
  const bridgeMasks = new Set(airportLinkRoads(route).map(([, , , raw]) => {
    const [s,l,t,m] = raw as number[];
    return signature(track.at(s,l,0), track.at(t,m,0));
  }));
  const unsubscribe = observeReservedRoad(ctx, points => {
    // These reservations intentionally use rail height, not the deck's actual Y.
    if (points.length !== 2 || !bridgeMasks.has(signature(points[0],points[1]))) paths.push(points);
  });
  const stop = () => { unsubscribe(); GeoBatch.prototype.add = original; };
  function summary() {
    let probes = 0, missing = 0, unknownY = 0, dividers = 0;
    const holes: number[][] = [];
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const a = path[i-1], b = path[i];
      if (a.y === undefined || b.y === undefined) { unknownY++; continue; }
      const count = Math.ceil(Math.hypot(a.x-b.x, a.z-b.z) / 2);
      for (let j = 0; j < count; j++) {
        const t = (j+.5)/count;
        const p = {x:a.x+t*(b.x-a.x), y:a.y+t*(b.y-a.y), z:a.z+t*(b.z-a.z)};
        probes++;
        const y = road.at(p, .5);
        if (y === undefined) {
          if (median.at({...p,y:p.y+.39},.13) !== undefined) { dividers++; continue; }
          missing++;
          if (holes.length < 4) holes.push([p.x,p.y,p.z].map(Math.round));
        } else if (!(j % 3)) {
          const cell = block(p, 0);
          if (cell) cell.road++;
        }
      }
    }
    // Parked cars are actual body meshes. Proximity is a screen, not proof of a driveway.
    const remote = cars.filter(p => {
      for (let r = 2; r <= 24; r += 2) for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        if (road.at({x:p.x + r*Math.cos(a), y:p.y, z:p.z + r*Math.sin(a)}, .8) !== undefined) return false;
      }
      return true;
    });
    const bins: Record<string, number> = {}, gaps = [];
    for (const side of [-1,1]) for (let s = 0; s+100 <= track.length; s += 100) {
      const bin = side * (1 + s/100), b = blocks.get(bin);
      bins[bin] = b?.hash ?? 0;
      if (b?.buildings || b?.road || b?.parked) continue;
      const q = s+50, lat = 40*side;
      const reserved = route.reserved?.find(z => !z.keepRoads && q >= z.from && q <= z.to && lat > z.lat0 && lat < z.lat1);
      const kind = reserved ? 'reservation' : T.structureAt(q)?.kind ?? (T.riverNear(q,lat,10) ? 'water'
        : route.noInfill?.some(z => q >= z.from && q <= z.to) ? 'no-infill'
        : T.nearStation(q,60) ? 'station' : T.isCity(q) ? 'city' : 'other');
      const previous = gaps.at(-1);
      if (previous && previous.side === side && previous.to === s && previous.kind === kind) previous.to += 100;
      else gaps.push({ from:s, to:s+100, side, kind });
    }
    return { paths: paths.length, probes, dividers, missing, unknownY, holes, parked:cars.length, remoteParked:remote.length,
      examples:remote.slice(0,4).map(p => p.toArray().map(Math.round)), bins,
      gaps: gaps.filter(g => g.to-g.from >= 200 || ['station','reservation','city'].includes(g.kind)),
      suppressions: route.reserved?.filter(z => !z.keepRoads && z.to-z.from >= 100 && z.lat1-z.lat0 >= 30) };
  }
  return { stop, summary };
}

// The airport bridge is built from instanced spans, not the road batch. Check both decks
// and the transition to each approach in XYZ. The four land-side tips remain review items.
function bridgeSurvey(scene: Scene) {
  const ends: Vector3[] = [], m = new Matrix4();
  scene.traverse(o => {
    if (!(o instanceof InstancedMesh) || !['airport-road-approach','airport-link-bridge'].includes(o.name)
        || o.material.color.getHex() !== 0x727f82) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      for (const z of [-.5,.5]) ends.push(new Vector3(0,0,z).applyMatrix4(m));
    }
  });
  const open = ends.filter(p => !ends.some(q => q !== p && p.distanceToSquared(q) < .1**2));
  return {spans:ends.length / 2, open:open.map(p => p.toArray().map(Math.round))};
}

// Sweep through physical station pavement and OSM pavement separately. A map way at
// the right coordinate is insufficient if a reserved area suppressed the final ribbon.
function plazaSurvey(ctx:GameContext, street:RoadSurface, sc:number) {
  const group = ctx.scene.getObjectByName('misaki-park-station')!;
  const deck = new RoadSurface();
  let triangles = 0;
  group.updateWorldMatrix(true,true);
  group.traverse(o => {
    if (!(o instanceof Mesh) || o.name !== 'road') return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const pos = g.attributes.position.array;
    deck.add(pos);
    triangles += pos.length/9;
    g.dispose();
  });
  const sign = layout(ctx,sc).west, T = getTerrain(ctx);
  const ties = [-12,ctx.route.stations.some(s=>s.name==='泉佐野') ? -76 : -40].map(center => {
    let shared = 0;
    for (let d=center-5;d<=center+5;d+=.5) for (let lat=-74;lat<=-60;lat+=.5) {
      const s = sc+d*sign, p = ctx.track.at(s,2+sign*(lat-2),0);
      p.y = T.groundY(s)+.1;
      if (street.at(p,.15)!==undefined && deck.at(p,.15)!==undefined) shared++;
    }
    return shared;
  });
  return {triangles,ties};
}

// Requiring coverage along the station front catches two missing street sections
// which checking registered centre lines alone could never have identified.
function kudoyamaSurvey(ctx: GameContext, street: RoadSurface) {
  const platform = ctx.route.stations.find(st => st.name === '九度山')?.platform;
  if (!platform) return;
  const side = platform.side === 'R' ? 1 : -1, center = (platform.from+platform.to)/2;
  const T = getTerrain(ctx);
  let probes = 0, holes = 0;
  function trace(a:number, x:number, b:number, z:number, half:number) {
    const len = Math.hypot(b-a,z-x), count = Math.ceil(len*2);
    for (let j=0; j<=count; ++j) for (const w of [-half,0,half]) {
      const s = center+a+(b-a)*j/count + (z-x)*w/len;
      const lat = side*(x+(z-x)*j/count - (b-a)*w/len);
      const p = ctx.track.at(s,lat,0); p.y = T.terrainY(s,lat)+.09;
      probes++;
      if (street.at(p,.18) === undefined) holes++;
    }
  }
  for (const lat of [-13,13]) trace(-100,lat,100,lat,1.35);
  trace(-42,21,42,21,1.16);
  for (const end of [-42,42]) trace(end,13,end,21,1.16);
  const stair = platform.from-6-center;
  trace(stair,4.34,stair,21,.74);
  trace(stair,21,-42,21,.74);
  return { probes, holes };
}

async function audit(id: string) {
  assert(ROUTES[id], 'Unknown route ' + id);
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene();
  const ctx = { route, track, scene, events: new EventBus(), camera: new PerspectiveCamera(),
    state: {train:{s:route.startS},state:'title'}, rng: createRng(12345), light: { night: 0, tunnel: 0 } } as GameContext;
  const road = new RoadSurface(), median = new RoadSurface(), original = GeoBatch.prototype.addTris;
  const gates = crossingSpans(ctx);
  await loadOsmFor(route);
  try {
    const station = route.stations.find(isMisakiPark);
    if (station) buildMisakiParkStation(ctx,station);
    GeoBatch.prototype.addTris = function (...args: Parameters<GeoBatch['addTris']>) {
      const [key, verts, color] = args;
      if (key === 'body' && color === 0xb4b6ad) median.add(verts);
      if (typeof color === 'number' && pavement.has(color)) road.add(verts);
      if (argsFull) original.apply(this, args);
    };
    buildCoastalLandmarks(ctx);
    buildStationLandmarks(ctx);
    if (route.airportBridge) { airportIslandTerrain(ctx); buildAirportTerminal(ctx); }
    const bridge = route.airportBridge ? bridgeSurvey(scene) : undefined;
    const stats = survey(ctx, road, median);
    const { approaches } = (() => { try { return buildTown(ctx); } finally { stats.stop(); } })();
    GeoBatch.prototype.addTris = original;
    buildCrossings(ctx, {} as import('../src/world/oncoming').OncomingSystem, approaches);
    let emitted = 0;
    scene.traverse(o => {
      if (!(o instanceof Mesh) || o.material?.name !== 'crossing-road') return;
      const g = o.geometry;
      road.add((g.index ? g.toNonIndexed() : g).attributes.position.array);
      emitted++;
    });
    assert.equal(emitted, gates.length, 'Check every rendered crossing');
    const T = getTerrain(ctx), failures = [];
    for (const { c, lo, hi } of gates) {
      const ends = [-1, 1].map(side => reach((along, depth) => {
        const s = c.s + along, lat = side < 0 ? lo - depth : hi + depth;
        const p = track.at(s, lat, 0);
        p.y = T.dryY(s) + T.reliefY(s, lat) + .09;
        return road.at(p, .85);
      }));
      if (ends.every(d => d === 28)) continue;
      const near = route.stations.reduce((a,b) => Math.abs(a.stopS - c.s) < Math.abs(b.stopS - c.s) ? a : b);
      failures.push({ id: c.id, s: c.s, station: near.name, delta: Math.round(c.s - near.stopS),
        foot: !!c.foot, ends, linked: approaches.get(c.id) ?? [false, false] });
    }
    const vehicles = failures.filter(f => !f.foot);
    const failed = vehicles.reduce((n, f) => n + f.ends.filter(d => d < 28).length, 0);
    const plaza = station && plazaSurvey(ctx,road,(station.platform.from+station.platform.to)/2);
    const kudoyama = kudoyamaSurvey(ctx,road);
    const town = stats.summary(), base = baseline.get(id);
    if (baselinePath) assert(base && base.vehicleGates+base.footGates === gates.length, 'Incomplete baseline: '+id);
    const sides = (rows: typeof failures) => rows.flatMap(f => f.ends.flatMap((d,i) => d < 28 ? [f.id+':'+i] : []));
    const old = sides(base?.failures ?? []), now = sides(failures);
    const comparison = base ? { resolved: old.filter(k => !now.includes(k)), added: now.filter(k => !old.includes(k)),
      // Bin +/- 1 starts at s=0. Zero is omitted: no change in an empty block is not evidence of work.
      unchanged: Object.entries(town.bins).filter(([k,v]) => v && base.town?.bins[k] === v).map(([k]) => Number(k)),
      changed: Object.keys(town.bins).filter(k => base.town?.bins[k] !== town.bins[k]).map(Number) } : undefined;
    console.log(JSON.stringify({ id, vehicleGates: gates.filter(g => !g.c.foot).length,
      footGates: gates.filter(g => g.c.foot).length, failedVehicleSides: failed,
      bothVehicleSides: vehicles.filter(f => f.ends.every(d => d < 28)).length, failures, bridge, plaza, kudoyama, town, comparison }));
    return failed + (kudoyama?.holes ?? 0) + (plaza && (!plaza.triangles || plaza.ties.some(n => !n)) ? 1 : 0) + (bridge && (bridge.spans < 360 || bridge.open.length !== 4) ? 1 : 0);
  } finally {
    GeoBatch.prototype.addTris = original;
    releaseRoadVerge(ctx);
    releaseOsmData();
    scene.traverse(o => { if (o instanceof Mesh) o.geometry.dispose(); }); scene.clear();
  }
}

fixtures();
const args = process.argv.slice(2), ids = args.filter(a => !a.startsWith('--'));
// By default intercept vertex streams before upload; --full also merges non-road meshes.
const argsFull = args.includes('--full');
const baselineArg = args.find(a => a.startsWith('--baseline='));
const baselinePath = baselineArg?.slice('--baseline='.length);
const baseline = new Map((baselinePath ? readFileSync(baselinePath,'utf8').trim().split('\n') : [])
  .map(line => { const row = JSON.parse(line); return [row.id, row] as const; }));
if (!args.includes('--fixtures')) {
  const first = ['misaki-wakayamako-up','misaki-wakayamako','izumisano-misaki-up','izumisano-misaki',
    'izumisano-wakayamako-up','izumisano-wakayamako','izumisano-up','izumisano','kishiwada-up','kishiwada',
    'shiokaze','shiokaze-up','namba','namba-up'];
  const routes = ids.length ? ids : [...new Set([...first, ...Object.keys(ROUTES)])];
  // Large through routes allocate many vertex buffers. Release the entire process between passes.
  if (routes.length === 1) {
    if (await audit(routes[0]) && args.includes('--strict')) process.exitCode = 1;
  } else {
    for (const id of routes) {
      const r = spawnSync(process.execPath, [process.argv[1], ...args.filter(a => a.startsWith('--')), id], {stdio:'inherit'});
      if (r.status !== 0) { console.error('Failed audit: '+id, r.signal ?? r.status); process.exitCode = 1; }
    }
  }
}
