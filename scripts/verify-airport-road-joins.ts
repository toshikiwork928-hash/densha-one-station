// Check the paved surface, not the centre of two stacked concrete solids.
// Run: esbuild scripts/verify-airport-road-joins.ts --bundle --platform=node --format=esm --external:three --outfile=output/verify-airport-road-joins.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { ROUTES } from '../src/route';
import { airport } from '../src/route/routes/airport';
import { trackLines } from '../src/route/service';
import { buildTrack } from '../src/route/track';
import { airportIslandTerrain } from '../src/world/airport-island';
import { bridgeApproaches, airportLinkRoadLat } from '../src/world/airport-link-roads';
import { buildAirportTerminal } from '../src/world/airport-terminal';
import { GeoBatch } from '../src/world/batch';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { releaseRoadVerge } from '../src/world/road-verge';
import { sectionFrame } from '../src/world/section-frame';
import { getTerrain } from '../src/world/terrain';
import { buildTown } from '../src/world/town-jp';
import { RoadSurface } from './road-clearance-qa';

const sink: any = new Proxy(() => {}, {
  get: (_, key) => key === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 393, innerHeight: 850, devicePixelRatio: 1 },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) },
  location: { search: '' }, matchMedia: () => ({ matches: true }) });

const pcol = new Set([0x505357, 0xd4d1c5]);
function collect(pavement: RoadSurface, build: () => void) {
  const orig = GeoBatch.prototype.addTris;
  GeoBatch.prototype.addTris = function(key, verts, color) {
    if (typeof color === 'number' && pcol.has(color)) pavement.add(verts);
  };
  try { build(); } finally { GeoBatch.prototype.addTris = orig; }
}

async function verify(id: string) {
  const route = ROUTES[id], frame = sectionFrame(airport, route)!, track = buildTrack(route);
  const scene = new THREE.Scene(), road = new RoadSurface(), ramp = new RoadSurface(), deck = new RoadSurface();
  const ctx = { route, track, scene, events: new EventBus(), camera: new THREE.PerspectiveCamera(),
    state: {train:{s:route.startS},state:'title'}, light: { night:0,tunnel:0 } } as GameContext;
  const at = (s: number, l: number) => track.at(frame.mapS(s), frame.mapL(l), 0);
  const T = getTerrain(ctx), bridge = airport.airportBridge!;
  await loadOsmFor(route);
  try {
    airportIslandTerrain(ctx);
    collect(ramp, () => buildAirportTerminal(ctx));
    // The steel section still carries the original instanced motorway deck.
    const m = new THREE.Matrix4();
    scene.traverse(o => {
      if (!(o instanceof THREE.InstancedMesh) || !['airport-link-bridge','airport-road-approach'].includes(o.name) ||
        (o.material as THREE.MeshLambertMaterial).color.getHex() !== 0x727f82) return;
      for (let i=0;i<o.count;i++) {
        o.getMatrixAt(i,m);
        const v = (x: number, z: number) => new THREE.Vector3(x,.5,z).applyMatrix4(m).toArray();
        (o.name === 'airport-link-bridge' ? deck : ramp).add([
          ...v(-.5,-.5),...v(-.5,.5),...v(.5,.5),...v(-.5,-.5),...v(.5,.5),...v(.5,-.5),
        ]);
      }
    });
    collect(road, () => { buildTown(ctx); });
    let checks = 0, maxStep = 0, minWire = Infinity;
    const rails = trackLines(route);
    for (const points of bridgeApproaches(bridge)) {
      const a=points[0], e=points.at(-1)!, inward = Math.sign(e.s-a.s), side = a.lat < 2 ? -1 : 1;
      const y0 = at(a.s,a.lat).y + 9.9;
      const y1 = T.dryY(frame.mapS(e.s)) + e.rise + .06;
      for (const [q, y, loc, outside] of [[a, y0, 'bridge', deck], [e, y1, 'map', road]] as const) {
        const middle=at(q.s,q.lat);middle.y=y;
        const delta=loc==='bridge' ? -inward : inward;
        const dd=loc==='bridge' ? 125/6 : 1;
        const l=loc==='bridge' ? airportLinkRoadLat(bridge,q.s+delta*dd,side) : q.lat+q.slope*delta;
        const tangent=at(q.s+delta*dd,l).sub(middle);tangent.y=0;tangent.normalize();
        for (const lane of [-.39,-.2,0,.2,.39]) for (const d of [-1,-.3,-.1,-.04,0,.04,.1,.3,1]) {
          const probe=middle.clone().addScaledVector(tangent,d).add(new THREE.Vector3(tangent.z*lane*q.width,0,-tangent.x*lane*q.width));
          const r=ramp.at(probe,.35), s=outside.at(probe,.35);
          assert.ok(r!==undefined || s!==undefined, id+' disconnected '+loc+' s='+q.s+' l='+q.lat+' lane='+lane+' d='+d);
          if (d<-.3) assert.notEqual(r,undefined,id+' missing pavement before '+loc);
          if (d>.3) assert.notEqual(s,undefined,id+' missing pavement after '+loc);
          if (r!==undefined && s!==undefined) maxStep=Math.max(maxStep,Math.abs(r-s));
          checks++;
        }
      }
      // Adjacent ramp strips must remain connected across their full vehicle lanes.
      for (let i=1;i+1<points.length;i++) {
        const q=points[i], p=at(q.s,q.lat), dx=at(points[i+1].s,points[i+1].lat).sub(at(points[i-1].s,points[i-1].lat));
        dx.y=0;dx.normalize();p.y=y0+(y1-y0)*q.blend;
        const y=ramp.at(p,8);
        assert.notEqual(y, undefined, id+' missing ramp at '+q.s);
        for(const off of [-.39,-.2,0,.2,.39])for(const along of [-.08,0,.08]){
          const v=p.clone().addScaledVector(dx,along).add(new THREE.Vector3(dx.z*q.width*off,0,-dx.x*q.width*off));v.y=y!;
          assert.notEqual(ramp.at(v,.15), undefined, id+' open deck seam at '+q.s+' offset '+off);
          checks++;
        }
        const s=frame.mapS(q.s);
        for(const rail of rails) if(s>=rail.from&&s<=rail.to){
          const wire=track.at(s,rail.lat(s),7);
          const hit=ramp.at(wire,8);
          if(hit===undefined || hit<wire.y-2)continue; // road may actually pass beneath a rail viaduct
          minWire=Math.min(minWire,hit-wire.y);
        }
      }
    }
    assert.ok(maxStep<.08, id+' pavement step '+maxStep);
    assert.ok(Number.isFinite(minWire) && minWire >= 2.6, id+' road deck intrudes on overhead clearance '+minWire);
    console.log(id, { lanesChecked:checks, maxStep: +maxStep.toFixed(3), roadAboveWire: +minWire.toFixed(2) });
  } finally {
    releaseRoadVerge(ctx); releaseOsmData();
    scene.traverse(o=>{ if(o instanceof THREE.Mesh)o.geometry.dispose(); }); scene.clear();
  }
}
for (const id of process.argv.length > 2 ? process.argv.slice(2) :
  ['airport','airport-up','airport-through','airport-through-up','airport-namba','airport-namba-up']) await verify(id);
