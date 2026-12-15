// Geometry-only check of the Kishiwada bank, roof and lights; run verify-tadaoka-diorama
// separately for the streets, parking entrance and surrounding buildings.
import assert from 'node:assert/strict';
import { Mesh, PerspectiveCamera, Scene } from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { sectionFrame } from '../src/world/section-frame';
import { northSites } from '../src/world/express-north';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { getTerrain } from '../src/world/terrain';

const site = northSites.find(s => s.kind === 'kishiwada-keirin')!;
const kind = site.kind;
let checked = 0;
for (const route of Object.values(ROUTES)) {
  if (!['忠岡','春木'].every(name => route.stations.some(s => s.name === name))) continue;
  const frame = sectionFrame(ROUTES.kishiwada,route)!;
  const scene = new Scene(), track = buildTrack(route), events = new EventBus();
  const ctx = {route,track,scene,events,camera:new PerspectiveCamera(),rng:createRng(12345),light:{night:0,tunnel:0}} as GameContext;
  buildStationLandmarks(ctx);
  const venue = scene.children.filter(o => o.name === kind);
  const lamps = scene.getObjectByName(kind+'-lights');
  assert(venue.length === 1 && venue[0] instanceof Mesh && lamps instanceof Mesh, route.id);
  const s = frame.mapS(site.s), p = track.at(s,frame.mapL(site.lat),0), t = track.trackAt(s);
  const sign = frame.rev ? -1 : 1, ground = getTerrain(ctx).groundY(s);
  let bank = 0, grass = 0;
  for (const mesh of [venue[0],lamps]) {
    const pos = mesh.geometry.getAttribute('position');
    assert(pos.array.every(Number.isFinite));
    for (let i=0; i<pos.count; i++) {
      const dx = pos.getX(i)-p.x, dz = pos.getZ(i)-p.z;
      const x = sign*(dx*t.rx+dz*t.rz), z = sign*(dz*t.rx-dx*t.rz), y = pos.getY(i)-ground;
      assert(Math.abs(x)<site.width/2 && Math.abs(z)<site.depth/2, route.id+': venue footprint');
      // Keep the infield open. Permit the judging box near its perimeter.
      if (Math.abs(x)<45 && Math.abs(z)<22) {
        assert(y<.4,route.id+': infield obstruction');
        grass++;
      }
      if (Math.abs(x)>74 && Math.abs(x)<87 && Math.abs(z)<2 && y>3.85) bank++;
    }
  }
  assert(bank>0 && grass>0);
  const initial = lamps.material.color.r;
  ctx.camera.position.copy(track.at(s,0,3));
  ctx.light.night=1;
  events.emit('frame',{dt:.1,time:0,state:'run'});
  assert(lamps.visible && lamps.material.color.r > initial, route.id+': floodlights');
  console.log(route.id, 'venue triangles', (venue[0].geometry.attributes.position.count+lamps.geometry.attributes.position.count)/3);
  checked++;
}
assert.equal(checked,10);
