// Feed the browser-side checker small Three.js objects with known results.
// No network or external fixtures. Run with: node tools/namba/cars_test.mjs
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./cars.js', import.meta.url), 'utf8')
  .replace('await import(mod)', 'THREE')
  .replace("await import('/src/world/namba-frame.ts')", '{nambaFrame:c=>c}')
  .replace("await import('/tools/namba/volumes.ts')", '{coordinates:()=>({loc:p=>[p.z,p.x]})}');
assert(!source.includes('import('));

for (const test of ['clear', 'post', 'shoe', 'low wire']) {
  const scene = new THREE.Scene();
  const group = name => {
    const root = new THREE.Group();
    root.name = name;
    scene.add(root);
    return root;
  };
  const box = (name, size, position, parent=scene) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial());
    mesh.position.set(...position);
    mesh.name = name;
    parent.add(mesh);
  };
  box('North_Shell_NM_Nose', [10,1,4], [10,.75,9800]);
  box('North_Shell_NM_Post', [.5,2,.5], [test==='post'?1.37:4,1.5,9702]);
  box('catenary-chunk4', [6,.2,.6], [0,6.3,9602]);

  const y = test==='shoe'?5.17:test==='low wire'?4.2:5.9;
  const geometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-.2,y,9500), new THREE.Vector3(.2,y,9590)
  ]);
  const wire = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial());
  wire.name = 'catenary-wire';
  scene.add(wire);
  const siding = new THREE.Group();
  siding.name = 'namba-parked-1';
  siding.visible = false;
  group('namba-parked').add(siding);
  const spare = new THREE.Group();
  spare.position.set(66,0,9950);
  siding.add(spare);
  box('train-shell', [2.9,5.2,19], [0,2.6,0], spare);
  const car = new THREE.Group();
  group('playerTrain').add(car);
  const counter = group('');
  for(const z of [9350,9370]){
    const other=new THREE.Group();
    other.position.set(32,0,z);
    box('train-shell',[2.9,5.2,19],[0,2.6,0],other);
    counter.add(other);
  }
  car.position.set(0,0,9860);
  box('train-shell', [2.9,5.2,19], [0,2.6,0], car);

  const window = {__densha:{scene, track:{trackAt:()=>({y:0})}, service:{cars:1}}};
  // Like the actual animation loop, each callback registers its next frame.
  window.tick = function loop() { car.position.z--; window.tick=loop; };
  window.finishNamba = () => {
    for(let k=0;k<1450;k++){
      window.tick();
      window.observeNambaCars?.();
    }
    return { state:'result' };
  };
  const check=runInNewContext(source, { THREE, window, performance:{getEntriesByType:()=>[]} });
  const r=await check();
  assert.equal(r.frames,1451);
  assert.equal(r.placements.playerTrain,1451);
  assert.equal(r.placements['namba-parked-1'],1);
  assert.equal(r.sets['timetable-counter'],2);
  assert.equal(r.maxStep,1);
  assert.equal(r.shoes>0,test==='shoe');
  assert.equal(r.conflicts>0,test==='post'||test==='low wire');
  if(test==='post')assert.equal(r.issues[0].part,'North_Shell_NM_Post');
  if(test==='low wire')assert.equal(r.issues[0].part,'catenary-wire');
  assert.equal(window.observeNambaCars,undefined);
  console.log(test,r.frames,'frames',r.narrow,'pairs',r.shoes,'shoe hits',r.conflicts,'cuts');
}
