// node_modules/.bin/esbuild scripts/verify-port-interchange.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=output/verify-port-interchange.mjs
// node output/verify-port-interchange.mjs
import assert from 'node:assert/strict';
import type { GameContext } from '../src/core/context';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { loadOsmFor, osmSceneryFor, releaseOsmData } from '../src/world/osm-town';
import { portFork } from '../src/world/port-interchange';
import { observeReservedRoad, releaseRoadVerge } from '../src/world/road-verge';
import { buildRoadCollisionIndex } from '../src/world/road-collision';
import { buildViaducts } from '../src/world/viaducts';
import { getTerrain } from '../src/world/terrain';

Object.assign(globalThis, { window: {} });
let runs = 0;
for (const route of Object.values(ROUTES)) {
  if (!route.stations.some(st => st.name === '和歌山港')) continue;
  await loadOsmFor(route);
  const data = osmSceneryFor(route)!;
  const lanes = data.roads.map(r => ({ pc:r[3] as number[], cls:Number(r[0]), w:Number(r[1]), first:Number(r[1]), last:Number(r[1]) }));
  const highways = data.highways!;
  const fork = portFork(lanes,highways);
  assert.ok(fork, route.id + ': 実ノードが一致する3分岐');
  assert.equal(fork.rows.length,highways.length);
  assert.equal(fork.arms.length,2);
  assert.equal(portFork(lanes.filter(l => l !== fork.lane), highways), undefined);
  assert.equal(portFork(lanes,highways.filter(r => r !== fork.arms[1].row)), undefined);
  assert.equal(portFork(lanes,highways.filter(r => r !== fork.main)), undefined);
  const track = buildTrack(route), ctx = { route, track } as GameContext;
  const ground = getTerrain(ctx).dryY, apex = track.at(fork.s,fork.l,0);
  const positions = new Map<string,{dx:number; dz:number; w:number; y:number}>();
  const stop = observeReservedRoad(ctx, (pts,w) => {
    for (const p of pts) {
      const dx=p.x-apex.x,dz=p.z-apex.z;
      if (Math.hypot(dx,dz) > 8.3 || Math.abs(p.y! - ground(fork.s)-10) > .01) continue;
      positions.set([dx,dz,w].join('/'),{dx,dz,w,y:p.y!});
    }
  });
  const noop = () => {};
  const no = () => false;
  const chunks = { at: () => ({ add: noop, addTris: noop }) };
  buildViaducts(ctx,fork.rows,chunks as any,{ground,gap:()=>100,nearLine:no,inReserved:no,underNear:no,
    streets:buildRoadCollisionIndex([]),port:fork});
  const split = [...positions.values()].filter(v => Math.hypot(v.dx,v.dz)<.001);
  const sides = [...positions.values()].filter(v => Math.abs(Math.hypot(v.dx,v.dz)-8.25)<.001);
  assert.ok(split.some(q => Math.abs(q.w-23)<.001) && split.some(q => q.w === 10), route.id+' 分流点を共有');
  assert.equal(sides.length,2, route.id+' 両側を保持');
  assert.ok(Math.hypot(sides[0].dx+sides[1].dx,sides[0].dz+sides[1].dz)<.001);
  assert.ok(sides.every(p=>p.w === 6.5));
  assert.ok(sides[0].w+sides[1].w+10 === 23);
  stop();
  releaseRoadVerge(ctx);
  releaseOsmData();
  runs++;
  console.log(route.id, '本線10m、左右の側道各6.5mと3本共通の23m断面を確認');
}
assert.ok(runs >= 4);
