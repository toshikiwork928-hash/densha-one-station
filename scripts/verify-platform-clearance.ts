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
import { registerPlatformSupports, supportBounds } from '../src/world/platform-supports';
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
  const path = (z: number) => clear.boardingSegment(slab,
    new THREE.Vector3(0,.55,z),new THREE.Vector3(-3.95,.55,z),true);
  assert(!path(-98), 'path intersects nested column');
  assert(path(-65), 'clear boarding gate');
}

// The same multi-leg part can live outside the platform subtree. The upper
// beam must not close the aisle unless an actual shorter copy puts it in reach.
{
  const scene = new THREE.Scene(), deck = new THREE.Group(), hall = new THREE.Group();
  scene.add(deck, hall);
  deck.position.set(19, 5, 46);
  deck.rotation.set(.03, .7, 0);
  hall.position.copy(deck.position);
  hall.rotation.copy(deck.rotation);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(9, 1, 40));
  slab.position.y = -.5;
  deck.add(slab);
  const boxes = [
    new THREE.BoxGeometry(.32, 3, .344).translate(-1.8, 1.5, 0),
    new THREE.BoxGeometry(.32, 3, .344).translate(1.8, 1.5, 0),
    new THREE.BoxGeometry(5, .3, 2).translate(0, 3, 0),
  ];
  const g = new THREE.BufferGeometry();
  const vertices = boxes.flatMap(b => Array.from(b.toNonIndexed().attributes.position.array));
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 3);
  mesh.userData.boardingReference = true;
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 0, 0));
  mesh.setMatrixAt(1, new THREE.Matrix4().makeScale(1, .6, 1).setPosition(0, 0, 6));
  mesh.setMatrixAt(2, new THREE.Matrix4().makeRotationY(Math.PI/2).setPosition(0, 0, -6));
  hall.add(mesh);
  registerPlatformSupports(mesh);
  const clear = platformClearance({scene} as GameContext);
  const through = (x: number, z: number) => clear.boardingSegment(slab,
    new THREE.Vector3(x, .5, z - .7), new THREE.Vector3(x, .5, z + .7), false);
  assert(!through(-1.8, 0) && !through(1.8, 0), 'both feet');
  assert(through(0, 0) && through(1.15, 0), 'usable gap between feet');
  assert(!through(0, 6) && through(3, 6), 'non-unit vertical scale');
  assert(!through(0, -7.8) && through(0, -6), 'rotated supports');
  const slant = new THREE.BufferGeometry();
  slant.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 4,4,0, 0,0,.5], 3));
  const [part] = supportBounds(slant);
  assert(Math.abs(part.max.x - 2.05) < 1e-6, 'clip a diagonal crossing walking height');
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
  const points = slabs.map(()=>[] as THREE.Vector3[]);
  const initial: THREE.Vector3[] = [];
  for(let i=0;i<=80;i++){
    ctx.events.emit('frame',{dt:.05,time:i,state:'run'});
    assert(contacts.count >= 2);
    for(let j=0;j<contacts.count;j++){
      contacts.getMatrixAt(j,world);
      pos.setFromMatrixPosition(world);
      if(i===0) initial.push(pos.clone());
      else assert(initial[j].distanceTo(pos)<.01,'no idle patrol');
      for(let k=0;k<slabs.length;k++) {
        pos.setFromMatrixPosition(world).applyMatrix4(inverse[k]);
        if(Math.abs(pos.x)<3.5) {
          assert(Math.abs(pos.x)<=3.5-1.26 && Math.abs(pos.z)<=104.01,'platform margins');
          points[k].push(pos.clone());
        }
      }
    }
  }
  for (let k=0; k<slabs.length; k++) {
    assert(points[k].length>=81,'both platforms have waiting passengers');
    const clearance = Math.min(...points[k].map(pt => Math.min(...piers[k].map(b => b.distanceToPoint(pt)))));
    console.log(id, k, { clearance, samples: points[k].length });
    assert(clearance > .43,'room around bridge piers');
  }
}
for(const route of ['misaki-wakayamako','misaki-wakayamako-up','izumisano-wakayamako','izumisano-wakayamako-up'])probe(route);
