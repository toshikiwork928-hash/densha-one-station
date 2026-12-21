import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createEnvironment } from '../src/env/environment';
import { attachPilotMotion } from '../src/world/scenery-pilot-motion';
import { buildWakayamashi } from '../src/world/wakayamashi';
import { buildCatenary } from '../src/world/catenary';
import { platformClearance } from '../src/world/platform-clearance';
import { P } from '../src/world/batch';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

// A translated, rotated child whose bottom and top vertices are both outside
// the test band. Testing only vertices allows crossing through its middle.
{
  const scene = new THREE.Scene(), platform = new THREE.Group(), fixture = new THREE.Group();
  scene.add(platform);
  platform.position.set(227, 2, -402); platform.rotation.y = -.52;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(7,1.1,220));
  slab.material.name = 'platform-slab'; slab.position.y = .55;
  platform.add(slab,fixture);
  fixture.position.set(1,1.1,-98); fixture.rotation.y = .16;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(5,7,4));
  tower.position.y = 3.5; fixture.add(tower);
  const clear = platformClearance({scene} as GameContext);
  assert(!clear.queue(slab,-98,-1), 'queue intersects nested column');
  assert(clear.queue(slab,-65,-1), 'clear boarding gate');
  const lane = clear.walk(slab,1);
  assert(lane && lane.z0 > 0 && lane.z1-lane.z0 > 15,'walker relocates to the other end');
}

function probe(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(), env = createEnvironment(scene);
  const ctx = { route, track, scene, events: new EventBus(), camera, rng: createRng(), env,
    renderer:{shadowMap:{enabled:false}}, state: {train:{s:route.startS}}, light: { night:0,tunnel:0 } } as GameContext;
  buildWakayamashi(ctx); buildCatenary(ctx);
  scene.updateMatrixWorld(true);
  const slabs: THREE.Mesh[] = [];
  scene.traverse(o=>{ if(o instanceof THREE.Mesh && o.material.name==='platform-slab')slabs.push(o); });
  assert.equal(slabs.length,2);
  camera.position.copy(slabs[0].localToWorld(new THREE.Vector3(0,2,-105)));
  camera.lookAt(slabs[1].localToWorld(new THREE.Vector3(0,1,-90)));
  const inverse = slabs.map(o=>o.matrixWorld.clone().invert());
  const active = attachPilotMotion(ctx); active.setEnabled(true);
  const contacts = scene.getObjectByName('pilot-contact') as THREE.InstancedMesh;
  // Derive pier footprints from actual independent geometry, not the production
  // clearance cache. The bridge base is an assembly of box-B parts.
  const piers = inverse.map((inv, k) => {
    const found: THREE.Box3[] = [];
    const group = scene.getObjectByName('wakayamashi')!;
    group.updateWorldMatrix(true,true);
    group.traverse(o => {
      if (!(o instanceof THREE.Mesh) || o.name !== 'c') return;
      const tr = inv.clone().multiply(o.matrixWorld), p = o.geometry.attributes.position;
      const pos = new THREE.Vector3();
      for (let first=0; first+P.boxB.count<=p.count; first+=P.boxB.count) {
        const box = new THREE.Box3();
        for (let i=first; i<first+P.boxB.count; i++) box.expandByPoint(pos.fromBufferAttribute(p,i).applyMatrix4(tr));
        const center = box.getCenter(pos);
        if (Math.abs(center.x)<.01 && Math.abs(center.z+90)<2 && box.min.y<(slabs[k].geometry as THREE.BoxGeometry).parameters.height / 2 + .01 && box.max.y>7) found.push(box);
      }
    });
    assert.equal(found.length,3,'external stair shaft and its two piers');
    return found;
  });
  const world = new THREE.Matrix4(), pos = new THREE.Vector3();
  const paths = slabs.map(()=>new THREE.Box3()), points = slabs.map(()=>[] as THREE.Vector3[]);
  for(let i=0;i<1600;i++){
    ctx.events.emit('frame',{dt:.05,time:i/20,state:'run'});
    assert(contacts.count >= 2);
    // 最後の2体がホーム端の従来の歩行者。その前は新しい待ち客。
    for(let j=contacts.count-2;j<contacts.count;j++){
      contacts.getMatrixAt(j,world);
      for(let k=0;k<slabs.length;k++) {
        pos.setFromMatrixPosition(world).applyMatrix4(inverse[k]);
        if(Math.abs(pos.x)<3.5){paths[k].expandByPoint(pos);points[k].push(pos.clone());}
      }
    }
  }
  for (let k=0; k<slabs.length; k++) {
    const clearance = Math.min(...points[k].map(pt => Math.min(...piers[k].map(b => b.distanceToPoint(pt)))));
    const hits = points[k].filter(pt => piers[k].some(b => b.containsPoint(pt))).length;
    const travel = paths[k].max.z-paths[k].min.z;
    const reversals = points[k].filter((pt,i,a) => i>0 && pt.z < a[i-1].z-.01).length;
    console.log(id, k, { travel, clearance, hits, frames: points[k].length });
    assert.equal(points[k].length,1600, 'both walkers present throughout');
    assert(travel > 15 && reversals > 100,'walk and return');
    assert(clearance > .63 && hits === 0, 'room for arms and bags while turning');
  }
}
for(const route of ['misaki-wakayamako','misaki-wakayamako-up','izumisano-wakayamako','izumisano-wakayamako-up'])probe(route);
