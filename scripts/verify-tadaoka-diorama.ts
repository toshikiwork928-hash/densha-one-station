// esbuild scripts/verify-tadaoka-diorama.ts --bundle --platform=node --format=esm --external:three --loader:.css=empty --outfile=node_modules/.cache/tadaoka.mjs && node node_modules/.cache/tadaoka.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GameContext } from '../src/core/context';
import { EventBus } from '../src/core/events';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { loadOsmFor, releaseOsmData, osmFor, waterMaskOf } from '../src/world/osm-town';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildTown } from '../src/world/town-jp';
import { makeTadaokaPlan, tadaokaEnabled } from '../src/world/tadaoka-plan';
import { onPavement } from '../src/world/road-verge';

const sink:any = new Proxy(()=>{}, {
  get:(_,k)=>k==='data'?new Uint8ClampedArray(4):sink,
  set:()=>true, apply:()=>sink,
});
Object.assign(globalThis,{window:{},location:{search:'?pilot=tadaoka'},
  document:{createElementNS:()=>({addEventListener(){},removeEventListener(){}}),
    createElement:()=>({getContext:()=>sink,style:{}})},matchMedia:()=>({matches:true})});

const route=structuredClone(ROUTES[process.argv[2] ?? 'kishiwada-up']), track=buildTrack(route);
assert(tadaokaEnabled(route));

assert(!tadaokaEnabled(ROUTES.shiokaze));
const plan=makeTadaokaPlan(route)!;
const xyz=(node:typeof plan.nodes[number])=>track.at(node.s,node.l,0);
const gates=plan.nodes.filter(n=>n.gate);
assert.equal(gates.length,6);
for(const n of plan.nodes) assert(n.gate||n.mouths.length>=2,'unconnected end at '+n.base+','+n.d);
const reached=new Set([gates[0]]);
for(const n of reached) {
  for(const m of n.mouths) reached.add(m.to);
  if(n.gate) for(const g of gates) if(g.gate===n.gate) reached.add(g);
}
assert.equal(reached.size,plan.nodes.length,'disconnected road loop');
const scene=new THREE.Scene(), events=new EventBus(), camera=new THREE.PerspectiveCamera();
const ctx={route,track,scene,events,camera,rng:createRng(12345),light:{night:0,tunnel:0}} as GameContext;
await loadOsmFor(route);
const pond=waterMaskOf(osmFor(route))!;
const t0=performance.now();
buildStationLandmarks(ctx);
const town=buildTown(ctx);
scene.updateMatrixWorld(true);
const generation=Math.round(performance.now()-t0);
for(const node of gates) assert.deepEqual(town.approaches.get(node.gate!),[true,true]);
const key=(i:number,j:number)=>i*65536+j;
const tile=(a:number)=>Math.floor(a/12);
type Triangle=[number,number,number,number,number,number,number,string];
const triangles=new Map<number,Triangle[]>();
let faces=0;
scene.traverse(obj=>{
  if(!(obj instanceof THREE.Mesh)) return;
  const g=obj.geometry as THREE.BufferGeometry, p=g.attributes.position;
  assert(p.array.every(Number.isFinite));
  const v=new THREE.Vector3();
  const pos=(i:number)=>v.fromBufferAttribute(p,g.index?g.index.getX(i):i).applyMatrix4(obj.matrixWorld).clone();
  const end=g.index?g.index.count:p.count;
  faces+=end/3;
  if(obj.name!=='body' && !obj.name.includes('keirin')) return;
  for(let i=0;i<end;i+=3){
    const a=pos(i),b=pos(i+1),c=pos(i+2);
    const y0=Math.min(a.y,b.y,c.y),y1=Math.max(a.y,b.y,c.y);
    if (y0>3.8 || y1<.104) continue;
    const kind=y0>.1099&&y1<.1101?1:y1>.165?-1:0;
    if (!kind) continue;
    const tri:Triangle=[a.x,a.z,b.x,b.z,c.x,c.z,kind,obj.name];
    for(let x=tile(Math.min(a.x,b.x,c.x));x<=tile(Math.max(a.x,b.x,c.x));x++)
      for(let y=tile(Math.min(a.z,b.z,c.z));y<=tile(Math.max(a.z,b.z,c.z));y++) {
        const k=key(x,y),cell=triangles.get(k)??[];
        cell.push(tri); triangles.set(k,cell);
      }
  }
});
let samples=0,holes=0,hits=0;
const error=new Map<string,string>();
for (const {a} of plan.links) {
  const p=xyz(a.node),q=xyz(a.to),v=q.clone().sub(p),length=v.length();
  v.normalize();
  const description=a.node.base+','+a.node.d+'→'+a.to.base+','+a.to.d;
  for(let f=0;f<=1;f+=.005) {
    const x=p.x+(q.x-p.x)*f, z=p.z+(q.z-p.z)*f;
    let s=a.node.s+(a.to.s-a.node.s)*f;
    for(let i=0;i<3;i++) {
      const v=track.trackAt(s);
      s+=(x-v.x)*v.rz-(z-v.z)*v.rx;
    }
    const v=track.trackAt(s);
    const l=(x-v.x)*v.rx+(z-v.z)*v.rz;
    assert(!pond(s,l,a.w/2+.25),'pond overlap '+description);
  }
  for (let d=.05;d<length;d+=.44) for(const offset of [-.8,-.4,0,.4,.8]) {
    const x=p.x+d*v.x-v.z*offset*a.w/2,z=p.z+d*v.z+v.x*offset*a.w/2;
    let covered=false, blocked=false;
    for(const [x1,z1,x2,z2,x3,z3,kind] of triangles.get(key(tile(x),tile(z)))??[]) {
      const a=(x-x1)*(z2-z1)-(z-z1)*(x2-x1), b=(x-x2)*(z3-z2)-(z-z2)*(x3-x2), c=(x-x3)*(z1-z3)-(z-z3)*(x1-x3);
      if(Math.max(a,b,c)>1e-6&&Math.min(a,b,c)<-1e-6 || Math.abs(a+b+c)<1e-8) continue;
      if (kind===1) covered=true; else blocked=true;
    }
    if (!covered || blocked) {
      if (!covered) holes++;
      if (blocked) hits++;
      if (!error.has(description)) error.set(description,`${covered?'blocked':'hole'} d=${d.toFixed(1)} m, lateral=${offset}`);
    }
    samples++;
  }
}
const trees=town.trees.filter(t=>plan.within(t.s,-10));
let onRoad=0;
for(const t of trees) if(onPavement(ctx,track.at(t.s,t.lat,0),2.1))onRoad++;
console.log({generation,faces,links:plan.links.length,nodes:plan.nodes.length,trees:trees.length,onRoad,samples,holes,hits},[...error].slice(0,24));
releaseOsmData();
assert.equal(holes+hits,0,'no blockage or gap in actual emitted road ribbons');

assert.equal(onRoad,0,'no tree canopy on the road');
