// esbuild scripts/verify-hagoromo.ts --bundle --platform=node --format=esm --external:three --outfile=node_modules/.cache/hagoromo.mjs && node node_modules/.cache/hagoromo.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { northSites } from '../src/world/express-north';
import { buildStationLandmarks, landmarkReservations } from '../src/world/station-landmark';
import { loadOsmFor, osmFor } from '../src/world/osm-town';
import { buildRoadCollisionIndex } from '../src/world/road-collision';
import { sectionFrame } from '../src/world/section-frame';
import { getTerrain } from '../src/world/terrain';

const site = northSites.find(x => x.kind === 'hagoromo-tower')!;
const deck = northSites.find(x => x.kind === 'hagoromo-deck')!;
let count = 0;
for (const route of Object.values(ROUTES)) {
  const includesStation = route.stations.some(x => x.name === '羽衣');
  const ctx = {
    route, track: buildTrack(route), scene: new THREE.Scene(), events: new EventBus(),
    light: { night: 0, tunnel: 0 }, camera: new THREE.PerspectiveCamera(),
  } as GameContext;
  await loadOsmFor(route);
  buildStationLandmarks(ctx);
  const towers = ctx.scene.children.filter(x => x.name === site.kind) as THREE.Mesh[];
  assert.equal(towers.length, Number(includesStation), route.id);
  if (!includesStation) continue;

  const frame = sectionFrame(ROUTES.shiokaze, route)!;
  const data = osmFor(route)!;
  const [, os, ol] = data.landmarks.find(([name]) => name === 'ブランズタワー羽衣')! as [string, number, number];
  const s = frame.mapS(site.s), l = frame.mapL(site.lat);
  assert.ok(Math.hypot(s - os, l - ol) < 5, route.id + ': 地図の敷地内');
  const zones = landmarkReservations(route).filter(r => os > r.from && os < r.to && ol > r.lat0 && ol < r.lat1);
  assert.equal(zones.length, 1, route.id + ': 自動生成と重複しない');
  assert.equal(zones[0].keepRoads, true);
  const roads = buildRoadCollisionIndex(data.roads);
  assert.equal(ctx.scene.children.filter(x => x.name === deck.kind).length, 1);
  const deckBox = new THREE.Box3().setFromObject(ctx.scene.getObjectByName(deck.kind)!);
  assert.ok(deckBox.min.y - getTerrain(ctx).groundY(frame.mapS(deck.s)) > 5.8, route.id + ': デッキ下の有効高さ');
  assert.equal(roads.intersectsBuilding(s, l, site.depth, site.width, site.angle * Math.PI / 180), false, route.id + ': 延長された歩道を避ける');
  const box = new THREE.Box3().setFromObject(towers[0]);
  assert.ok(Math.abs(box.max.y - getTerrain(ctx).groundY(s) - 79) < .01);
  const track = ctx.track.trackAt(s), side = frame.rev ? -1 : 1;
  const mesh = towers[0].geometry.attributes.position;
  for (let i = 0; i < mesh.count; i++) {
    const lat = (mesh.getX(i) - track.x) * track.rx + (mesh.getZ(i) - track.z) * track.rz;
    assert.ok((lat - 2) * side > 12, route.id + ': 駅の東側でホームと干渉しない');
  }
  const lights = ctx.scene.getObjectByName(site.kind + '-lights') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const day = lights.material.color.r;
  ctx.camera.position.copy(ctx.track.at(s - 900, 0, 2));
  ctx.light.night = 1;
  ctx.events.emit('frame', { dt: .1, time: 0, state: 'run' });
  assert.ok(towers[0].visible && lights.visible && lights.material.color.r > day, route.id + ': 夜間・遠景');
  ctx.camera.position.copy(ctx.track.at(s - 2300, 0, 2));
  ctx.events.emit('frame', { dt: .1, time: 0, state: 'run' });
  assert.ok(!towers[0].visible && !lights.visible);
  console.log(route.id, (mesh.count + lights.geometry.attributes.position.count) / 3, 'triangles');
  count++;
}
console.log('羽衣のタワー:', count, '/', Object.keys(ROUTES).length, 'コース。羽衣を通るときだけ1棟');
