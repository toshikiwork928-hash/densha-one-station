// Run with esbuild --bundle --platform=node --format=esm --external:three. No DOM or GPU required.
// Read the actual instanced geometry: testing the recipe alone misses two branches both suppressing sleepers.
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { trackLines, type TrackLine } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { buildTrackMesh, loopTracks } from '../src/world/track-mesh';

type Tie = { x: number; z: number; y: number; dx: number; dz: number; reach: number };
const cell = (x: number, z: number) => Math.floor(x / 3) * 100000 + Math.floor(z / 3);
const failures: string[] = [];

// Separating-axis test of the actual 2 m by .22 m boxes, including scaled turnout timbers.
function intersect(a: Tie, b: Tie) {
  const x = b.x - a.x, z = b.z - a.z;
  if (Math.abs(a.y - b.y) > .14 || Math.abs(x) > 5 || Math.abs(z) > 5) return false;
  const c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
  const spans = (p: Tie, q: Tie) =>
    Math.abs(x * p.dx + z * p.dz) < p.reach + c * q.reach + s * .11 &&
    Math.abs(x * p.dz - z * p.dx) < .11 + c * .11 + s * q.reach;
  return spans(a, b) && spans(b, a);
}

function test(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route);
  const scene = new THREE.Scene(), ctx = { scene, track, route, events: new EventBus() } as GameContext;
  buildTrackMesh(ctx);
  const grid = new Map<number, Tie[]>(), previous = new Map<string, Tie>();
  const pairs = [['wk-6', 'wk-depot-lead'], ['kada', 'kada-b']];
  const junctions = new Map(pairs.flat().map(name => ['extra-sleepers:' + name, [] as Tie[]] as const));
  let maxTurn = 0, n = 0, kada = 0, gaugeError = 0, skew = 0;
  scene.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh)) return;
    if (o.name.startsWith('extra-sleepers:kada')) {
      const rails = o.parent!.children.filter((q): q is THREE.Mesh => q instanceof THREE.Mesh &&
        !Array.isArray(q.material) && q.material.name === 'running-rails');
      assert.equal(rails.length, 2);
      const heads = rails.map(r => {
        const a = r.geometry.getAttribute('position'), v = (i: number) => new THREE.Vector3().fromBufferAttribute(a, i);
        return Array.from({ length: a.count / 4 }, (_, i) => v(4 * i + 1).lerp(v(4 * i + 2), .5));
      });
      const centres = heads[0].map((p, i) => p.clone().lerp(heads[1][i], .5));
      for (let i = 1; i + 1 < centres.length; i++) {
        const across = heads[1][i].clone().sub(heads[0][i]);
        gaugeError = Math.max(gaugeError, Math.abs(across.length() - 1.07));
        const forward = centres[i + 1].clone().sub(centres[i - 1]).normalize();
        skew = Math.max(skew, Math.abs(across.normalize().dot(forward)));
      }
    }
    const m = o.instanceMatrix.array;
    for (let i = 0; i < o.count; i++) {
      const k = i * 16, reach = Math.hypot(m[k], m[k + 2]);
      const t = { x: m[k + 12], y: m[k + 13], z: m[k + 14], dx: m[k] / reach, dz: m[k + 2] / reach, reach };
      assert.ok(Number.isFinite(t.x + t.y + t.z + t.dx + t.dz) && reach > .99, id);
      const key = cell(t.x, t.z);
      let bucket = grid.get(key);
      if (!bucket) grid.set(key, bucket = []);
      bucket.push(t); n++;
      junctions.get(o.name)?.push(t);
      if (o.name.startsWith('extra-sleepers:kada')) {
        const p = previous.get(o.name);
        if (p && Math.hypot(p.x - t.x, p.z - t.z) < 1.3) {
          const turn = Math.abs(Math.atan2(t.dx * p.dz - t.dz * p.dx, t.dx * p.dx + t.dz * p.dz)) * 180 / Math.PI;
          maxTurn = Math.max(turn, maxTurn);
        }
        previous.set(o.name, t); kada++;
      }
    }
  });
  assert.ok(n > 0);
  let overlaps = 0;
  for (const [owner, branch] of pairs) {
    if (!route.extraTracks?.some(l => l.id === branch)) continue;
    const a = junctions.get('extra-sleepers:' + owner)!, b = junctions.get('extra-sleepers:' + branch)!;
    assert.ok(a.length && b.length, id + ' / ' + branch);
    for (const p of a) for (const q of b) if (intersect(p, q)) overlaps++;
  }
  if (overlaps) failures.push(id + ' / overlapping turnout timbers ' + overlaps);
  const spans: [string, TrackLine][] = trackLines(route).map((l, i) =>
    [l.kind === 'extra' ? route.extraTracks![i - route.tracks.length].id : l.kind + '-' + i, l]);
  for (const l of loopTracks(ctx)) spans.push(['loop-' + l.z.index, { kind: 'extra', lat: l.lat, from: l.z.inFrom, to: l.z.outTo, bumpers: [] }]);
  const defects: Record<string, number> = {};
  let worst = 0, worstId = '', worstS = 0, probes = 0, bulk = 0;
  const issues: [string, number, number][] = [];
  for (const [name, line] of spans) {
    let gap = 0, last = 0, maxGap = 0, at = 0, distance = 0;
    let prev: THREE.Vector3 | undefined;
    const stride = name.startsWith('kada') ? .1 : .4;
    for (let j = 0; j <= Math.ceil((line.to - line.from) / stride); j++) {
      const s = Math.min(line.to, line.from + j * stride);
      const p = track.at(s, line.lat(s), .27);
      if (prev) distance += p.distanceTo(prev);
      prev = p; probes++;
      // A sleeper has to span both rail heads, not merely be near the centre line.
      const key = cell(p.x, p.z);
      let best = Infinity;
      for (const step of [0, -1, 1, 100000, -100000, 99999, -99999, 100001, -100001]) {
        const bucket = grid.get(key + step);
        if (!bucket) continue;
        for (const t of bucket) {
          if (Math.abs(p.y - t.y) > .12) continue;
          const x = p.x - t.x, z = p.z - t.z;
          if (Math.abs(x * t.dx + z * t.dz) > t.reach - .535 + .02) continue;
          const along = x * t.dz - z * t.dx;
          if (Math.abs(along) < Math.abs(best)) best = along;
        }
        if (Math.abs(best) < .2) break;
      }
      if (Math.abs(best) < .6) {
        const next = distance - best;
        gap = next - last;
        last = Math.max(last, next);
      } else gap = distance - last;
      if (gap > maxGap) { maxGap = gap; at = s; }
    }
    bulk += distance;
    if (maxGap > worst) { worst = maxGap; worstId = name; worstS = at; }
    if (/^(wk-|kada|koya-|namba-[13]$|misaki-t5|airport-(down|up)|hakotsukuri)/.test(name)) defects[name] = +maxGap.toFixed(3);
    // Two 0.65 m intervals plus 0.12 m for mapping onto a neighbouring track at a turnout.
    if (maxGap > (junctions.has('extra-sleepers:' + name) ? .8 : 1.42)) issues.push([name, +maxGap.toFixed(2), +at.toFixed(1)]);
  }
  if (route.extraTracks?.some(x => x.id === 'kada') && (kada < 700 || maxTurn > 3 || gaugeError > .005 || skew > .02)) failures.push(id + ' / kada ' + maxTurn);
  if (issues.length) failures.push(id + ' / ' + JSON.stringify(issues));
  console.log(JSON.stringify({id, n, metres: Math.round(bulk), probes, worst: +worst.toFixed(3), worstId, at: Math.round(worstS), kada, overlaps, maxTurn: +maxTurn.toFixed(3), gaugeError: +gaugeError.toFixed(4), skew: +skew.toFixed(4), defects, issues}));
}
const southToNorth = ['misaki-wakayamako-up', 'misaki-wakayamako', 'izumisano-wakayamako-up','izumisano-wakayamako',
  'izumisano-misaki-up','izumisano-misaki','izumisano-up','izumisano','kishiwada-up','kishiwada',
  'shiokaze','shiokaze-up','namba','namba-up'];
const all = [...new Set([...southToNorth, ...Object.keys(ROUTES)])];
for (const id of process.argv.length > 2 ? process.argv.slice(2) : all) test(id);
assert.deepEqual(failures, []);
