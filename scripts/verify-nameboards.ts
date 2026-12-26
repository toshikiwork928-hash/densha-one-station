import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { createEnvironment } from '../src/env/environment';
const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink, set: () => true, apply: () => sink,
});
Object.assign(globalThis, { window: { innerWidth: 1129, innerHeight: 938, devicePixelRatio: 1 }, location: { search: '' },
  document: { createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

import { readFileSync } from 'node:fs';
import { loadEntries } from '../src/world/field/station-entries';
import { loadSeating } from '../src/world/field/seating';
import { buildStations } from '../src/world/stations';
import { nambaFrame } from '../src/world/namba-frame';
import { buildNambaTerminal } from '../src/world/namba-terminal';
import { PLATFORM_TOP } from '../src/world/platform-level';

// Use the distributed meshes and real loader. Node has no image decoder;
// decoded textures, shader output and visibility are checked in the game.
const request=globalThis.fetch;
Object.assign(globalThis,{ self:globalThis, createImageBitmap:async()=>({width:1,height:1}),
  fetch:(url:URL|string)=>String(url).startsWith('blob:')?request(url):
    new Response(readFileSync('src/world/field/'+String(url).split('/').pop())) });

async function probe(id:string,low:boolean) {
  const route=structuredClone(ROUTES[id]),track=buildTrack(route),scene=new THREE.Scene();
  const ctx={route,track,scene,events:new EventBus(),camera:new THREE.PerspectiveCamera(),rng:createRng(),
    env:createEnvironment(scene),renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},
    state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as GameContext;
  await Promise.all([loadSouth(ctx,low),loadEntries(ctx,low),loadSeating(ctx,low)]);
  buildStations(ctx);
  buildWakayamashi(ctx);
  if(route.airportBridge)buildRinkuCanopy(ctx);
  const n=nambaFrame(ctx);
  if(n)buildNambaTerminal(n,ctx);
  scene.updateMatrixWorld(true);
  const boards:THREE.Mesh[]=[];
  const fixtures:{mesh:THREE.Mesh;matrix:THREE.Matrix4;bounds:THREE.Box3}[]=[];
  scene.traverse(m=>{
    if(!(m instanceof THREE.Mesh))return;
    if(m.name.startsWith('StationName_')){boards.push(m);return}
    // Wall and hanging signs are non-indexed batches of six vertices per plane.
    if(m.name==='signA'||m.name==='signB'){
      const {position,uv}=m.geometry.attributes;
      assert.equal(position.count%6,0);
      for(let i=0;i<position.count;i+=6){
        const v=(u:number,t:number)=>{
          for(let j=i;j<i+6;j++)if(uv.getX(j)===u&&uv.getY(j)===t)
            return new THREE.Vector3().fromBufferAttribute(position,j).applyMatrix4(m.matrixWorld);
          throw Error('sign UV');
        };
        const o=v(0,0),x=v(1,0).sub(o),y=v(0,1).sub(o);
        const center=o.clone().lerp(v(1,1),.5);
        const board=new THREE.Mesh(new THREE.PlaneGeometry(x.length(),y.length()));
        board.name='StationName_'+(x.length()<4?'なんば':'壁面');
        board.matrixWorld.makeBasis(x.normalize(),y.normalize(),new THREE.Vector3().crossVectors(x,y)).setPosition(center);
        boards.push(board);
      }
      return;
    }
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    for(let i=0;i<(m instanceof THREE.InstancedMesh?m.count:1);i++){
      const matrix=m.matrixWorld.clone();
      if(m instanceof THREE.InstancedMesh){const a=new THREE.Matrix4();m.getMatrixAt(i,a);matrix.multiply(a)}
      fixtures.push({mesh:m,matrix,bounds:m.geometry.boundingBox.clone().applyMatrix4(matrix)});
    }
  });
  if(id==='airport'&&process.env.KIX_ACCESS)(await import('../tools/kix/access')).checkKixAccess(ctx);
  const touched=new Set<string>();
  const contacts=new Set<string>();
  assert(boards.length>0,id);
  for(const board of boards){
    const name=board.name.slice(12),z=board.position.z;
    touched.add(name);
    const world=board.matrixWorld,inverse=world.clone().invert();
    const {width,height}=board.geometry.parameters;
    const face=new THREE.Box3(new THREE.Vector3(-width/2+.01,-height/2+.006,-.001),new THREE.Vector3(width/2-.01,height/2-.006,.001));
    const back=new THREE.Box3(new THREE.Vector3(-.1,-.1,-.009),new THREE.Vector3(.1,.1,-.001));
    let held=false;
    const region=face.clone().union(back).applyMatrix4(world);
    const tri=new THREE.Triangle();
    for(const {mesh,matrix,bounds} of fixtures){
      if(!region.intersectsBox(bounds))continue;
      const local=inverse.clone().multiply(matrix),g=mesh.geometry,pos=g.attributes.position,idx=g.index;
      const sample=(v:THREE.Vector3,i:number)=>v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(local);
      for(let i=0;i<(idx?.count??pos.count);i+=3){
        sample(tri.a,i);sample(tri.b,i+1);sample(tri.c,i+2);
        if(!held&&back.intersectsTriangle(tri))held=true;
        if(face.intersectsTriangle(tri)){
          contacts.add([name,z,mesh.name,tri.a.toArray().map(x=>+x.toFixed(2))].join('/'));break;
        }
      }
    }
    if(!held)contacts.add('unsupported '+name+' '+z);
    if(!board.parent)continue;
    // The two feet must stand on a station slab outside any stair openings.
    for(const dz of [-1.49,1.49]) {
      const ok=board.parent!.children.some(m=>m instanceof THREE.Mesh&&m.userData.platformStation&&
        Math.abs(z+dz-m.position.z)<m.geometry.parameters.depth/2&&
        Math.abs(board.position.x-m.position.x)<m.geometry.parameters.width/2&&
        Math.abs(m.position.y+m.geometry.parameters.height/2-PLATFORM_TOP)<.001);
      if(!ok)contacts.add('foot '+name+' '+z);
    }
  }
  console.log(id,low,boards.length,[...touched].join(' '),JSON.stringify([...contacts]));
  if(route.airportBridge){
    const r=boards.filter(m=>m.name==='StationName_りんくうタウン');
    assert.equal(r.length,8);assert(r.every(m=>Math.abs(m.position.z)===60));
    assert.equal(fixtures.filter(x=>x.mesh.name==='South_Shell_RinkuBoard').length,4);
  }
  if(contacts.size)process.exitCode=1;
}
import { loadSouth } from '../src/world/field/south';
import { buildRinkuCanopy } from '../src/world/rinku-canopy';
import { buildWakayamashi } from '../src/world/wakayamashi';
for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(ROUTES))await probe(id,false);
await probe('airport-up',true);
