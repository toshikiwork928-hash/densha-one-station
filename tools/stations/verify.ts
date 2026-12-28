// Run via node tools/stations/check.mjs. Uses distributed, compressed GLB accessors
// and the production path finder. The browser run separately decodes textures.
import assert from 'node:assert/strict';
import { box, horizontal, triangles, checkBoarding } from './exercise';
import { accessProbes } from './access';
import { checkContacts } from './contacts';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { GameContext } from '../../src/core/context';
import { EventBus } from '../../src/core/events';
import { createRng } from '../../src/core/rng';
import { ROUTES } from '../../src/route';
import { buildTrack } from '../../src/route/track';
import { createEnvironment } from '../../src/env/environment';
import { applyService, trackSpan } from '../../src/route/service';
import { buildCatenary, catenaryPoles } from '../../src/world/catenary';
import { loadEntries } from '../../src/world/field/station-entries';
import { stationPilot } from '../../src/world/field/station-pilot';
import { loadNorth, finishNorth } from '../../src/world/north/field';
import { loadSeating, installSeating } from '../../src/world/field/seating';
import { buildStructures } from '../../src/world/structures';
import { buildTerrain } from '../../src/world/terrain';
import { loadOsmFor } from '../../src/world/osm-town';
import { buildStations } from '../../src/world/stations';
import { PLATFORM_TOP } from '../../src/world/platform-level';
import { platformClearance, lineHits } from '../../src/world/platform-clearance';
import plans from '../../src/world/field/station-pilot.json';

const sink: any = new Proxy(() => {}, {
  get: (_,k) => k === Symbol.toPrimitive ? () => 0 : k==='data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
const request=globalThis.fetch;
let missing=false;
Object.assign(globalThis, { self: globalThis, window:{innerWidth:1129,innerHeight:938,devicePixelRatio:1}, location:{search:''},
  document:{createElement:()=>({getContext:()=>sink,style:{}})}, matchMedia:()=>({matches:false}),
  createImageBitmap:async()=>({width:1,height:1}), fetch:(url:URL|string)=>{
    if(String(url).startsWith('blob:'))return request(url);
    const file=String(url).split('/').at(-1)!;
    if(missing&&file.startsWith('station-pilot'))return new Response('',{status:404});
    return new Response(readFileSync('src/world/field/'+file));
  },
});
type Slab = THREE.Mesh<THREE.BoxGeometry>;
type Name = keyof typeof plans;
const selected = ['七道','蛸地蔵'] as const;
const EPS=.0005;
// Check the rendered coverage, not just absence of hits. A set of perfectly
// coincident sheets can clear every mast yet leave most of the roof open.
function flashingCheck(group:THREE.Object3D,poles:THREE.Vector3[]){
  const strip=group.getObjectByName('Shell_TakoFlashing');
  assert(strip instanceof THREE.InstancedMesh);
  const [from,to,offset,y,r]=plans.蛸地蔵.flashing;
  const m=new THREE.Matrix4(), bounds=new THREE.Box3();
  strip.geometry.computeBoundingBox();
  const sheets=[];
  for(let i=0;i<strip.count;i++){
    strip.getMatrixAt(i,m);
    bounds.copy(strip.geometry.boundingBox!).applyMatrix4(m);
    assert(Math.abs(bounds.min.y-(y-.052))<EPS && Math.abs(bounds.max.y-(y+.052))<EPS);
    const side=Math.sign(bounds.min.x);
    assert(Math.abs(bounds.min.x-(side*offset-r))<EPS && Math.abs(bounds.max.x-(side*offset+r))<EPS);
    sheets.push({side,from:bounds.min.z,to:bounds.max.z});
  }
  for(const side of [-1,1]){
    const intervals=sheets.filter(row=>row.side===side).sort((a,b)=>a.from-b.from);
    const breaks=poles.filter(p=>Math.abs(p.x-side*offset)<r && p.z+r>from && p.z-r<to)
      .map(p=>({from:Math.max(from,p.z-r),to:Math.min(to,p.z+r)}));
    assert(intervals.length>0);
    let cursor=from;
    for(const span of intervals.concat(breaks.map(b=>({...b,side}))).sort((a,b)=>a.from-b.from)){
      assert(span.to>span.from && Math.abs(span.from-cursor)<EPS,
        'roof gap or duplicate flashing at side '+side+' Z='+cursor+' next='+span.from);
      cursor=span.to;
    }
    assert(Math.abs(cursor-to)<EPS);
  }
  return sheets.length;
}

function stationGeometry(ctx:GameContext,name:Name,slabs:Slab[],low:boolean) {
  const group=ctx.scene.getObjectByName('StationPilot_'+name);
  assert(group && group.visible);
  checkContacts(ctx.scene,group,name);
  const frame=stationPilot(ctx.scene,name)!;
  const inv=group.matrixWorld.clone().invert(), island=name==='七道',axis=island?4.7:2;
  assert.equal(group.children.filter(m=>m.name.startsWith('Detail_')).length,low?0:plans[name].pieces.length);
  const track=trackSpan(ctx.route,frame.s);
  const out=track.map(x=>ctx.track.at(frame.s,x,0).applyMatrix4(inv).x).sort((a,b)=>a-b);
  assert(Math.abs(out[0]+axis)<EPS && Math.abs(out[1]-axis)<EPS);
  assert.equal(slabs.length,island?1:2);
  // The protected strip includes the entire 220 m slab, not just the chosen stop.
  const poles=catenaryPoles(ctx.scene).map(p=>ctx.track.at(p.s,p.lat,0).applyMatrix4(inv))
    .filter(p=>Math.abs(p.z)<111);
  const roofSheets=island?undefined:flashingCheck(group,poles);
  const poleBoxes=poles.map(p=>box(p.x,3.55,p.z,.49,6.9,.49));
  const limits = [-axis,axis].flatMap(x=>[
    box(x,2.74,0,3.0,5.48,220), // rolling stock and sills
    // Enforce the wider structure gauge used by src/debug/clearance.ts on the
    // added mesh only. Rail datum .38, limits .40 / 1.15 / 4.50 above it.
    box(x,1.155,0,3.10,.75,220),
    box(x,3.205,0,3.80,3.35,220),
    box(x+Math.sign(x)*(island?-1:1)*2.574,PLATFORM_TOP+1.065,0,2.14,1.969,220),
  ]);
  const declared = plans[name].obstacles.map(row=>{
    const [x,z,w,d]=row.slice(1).map(Number);
    return box(x,PLATFORM_TOP+1.065,z,w+.002,1.976,d+.002);
  });
  const swept=slabs.map(f=>box(0,1.065+PLATFORM_TOP/2,0,
    f.geometry.parameters.width-.001,1.969,219.999).applyMatrix4(inv.clone().multiply(f.matrixWorld)));
  let tris=0, distance=Infinity;
  const sample=new THREE.Box3(), minY=PLATFORM_TOP+.08, maxY=PLATFORM_TOP+2.05;
  const hits=new Set<string>();
  const access=/^(namba-izumisano|izumisano-namba)$/.test(ctx.route.id)?accessProbes(name):undefined;
  // Remove only the fresh proxy when enumerating fixtures already on the slab.
  // Restoring it before we ask for the real walk lane is important.
  const proxy=group.getObjectByName('StationFootprint_'+name)!;
  group.remove(proxy);
  const existing=platformClearance(ctx);
  group.add(proxy);
  const clearance=platformClearance(ctx);
  // Confirm that the production walk/boarding code actually receives the
  // envelopes in slab coordinates. Counting the source JSON alone is not enough.
  const delivered=slabs.flatMap(f=>{
    const current=clearance.obstacles(f);
    assert.equal(current.length-existing.obstacles(f).length,island?18:28);
    const m=inv.clone().multiply(f.matrixWorld);
    return current.map(o=>new THREE.Box3(new THREE.Vector3(o.x0,0,o.z0),
      new THREE.Vector3(o.x1,1,o.z1)).applyMatrix4(m));
  });
  for(const row of plans[name].obstacles){
    const [x,z,w,d]=row.slice(1).map(Number);
    const ok=delivered.some(o=>Math.abs(o.min.x-x+w/2)<EPS && Math.abs(o.max.x-x-w/2)<EPS &&
      Math.abs(o.min.z-z+d/2)<EPS && Math.abs(o.max.z-z-d/2)<EPS);
    assert(ok,name+' unregistered obstacle '+JSON.stringify(row));
  }
  const walks=slabs.map(f=>clearance.walk(f,f.position.x>0?-1:1));
  for(const [i,slab] of slabs.entries()){
    const m=inv.clone().multiply(slab.matrixWorld);
    for(const o of existing.obstacles(slab)){
      const bb=new THREE.Box3(new THREE.Vector3(o.x0,0,o.z0),new THREE.Vector3(o.x1,1,o.z1)).applyMatrix4(m);
      for(const [j,target] of declared.entries()){
        if(target.max.x<bb.min.x || target.min.x>bb.max.x || target.max.z<bb.min.z || target.min.z>bb.max.z)continue;
        const c=bb.getCenter(new THREE.Vector3());
        hits.add('fixture '+c.x.toFixed(3)+'/'+c.z.toFixed(3)+' overlaps '+JSON.stringify(plans[name].obstacles[j]));
      }
    }
    const lane=walks[i];
    assert(lane&&lane.z1-lane.z0>=8-EPS);
    limits.push(box(lane.x,PLATFORM_TOP/2+1.065,(lane.z0+lane.z1)/2,1.278,1.969,lane.z1-lane.z0+1.278).applyMatrix4(m));
    if(access)triangles(slab,inv,t=>access.triangle(t,'floor'));
  }
  for(const mesh of group.children){
    if(!(mesh instanceof THREE.Mesh)||!mesh.visible)continue;
    triangles(mesh,inv,t=>{
      access?.triangle(t,mesh.name);
      tris++;
      sample.setFromPoints([t.a,t.b,t.c]);
      if(sample.max.y<0 || sample.min.y>7.2)return;
      if(limits.some(b=>b.intersectsBox(sample)&&b.intersectsTriangle(t)))hits.add(mesh.name+' train or queue');
      if(poleBoxes.some(b=>b.intersectsBox(sample)&&b.intersectsTriangle(t)))hits.add(mesh.name+' mast '+sample.getCenter(new THREE.Vector3()).toArray().map(v=>v.toFixed(2)).join('/')+' poles '+poles.map(v=>v.z.toFixed(1)));
      if(sample.max.y<minY||sample.min.y>maxY)return;
      for(const v of [t.a,t.b,t.c])if(v.y>=minY&&v.y<=maxY)
        distance=Math.min(distance,Math.abs(Math.abs(v.x)-axis));
      if(!swept.some(b=>b.intersectsBox(sample)&&b.intersectsTriangle(t)))return;
      for(const v of [t.a,t.b,t.c]) {
        if(!swept.some(b=>b.containsPoint(v))) continue;
        if(!declared.some(b=>b.containsPoint(v)))hits.add(mesh.name+' envelope '+v.toArray().map(a=>a.toFixed(2)).join('/'));
      }
    });
  }
  assert(!hits.size,name+' '+[...hits].slice(0,8).join(' '));
  for(const floor of slabs){
    const {width,height,depth}=floor.geometry.parameters;
    assert(Math.abs(width-(island?6.38:5.06))<EPS&&height===PLATFORM_TOP&&Math.abs(depth-220)<EPS);
    if(island){
      for(const [z,w,d] of plans.七道.floorCuts) {
        const empty=box(0,.755,z,w-.002,1.52,d-.002);
        triangles(floor,inv,t=>assert(!empty.intersectsTriangle(t),'platform cap seals opening'));
      }
      const holes=plans.七道.deckCuts.map(([z,w,d])=>box(0,-.54,z,w-.002,1.14,d-.002));
      let deck=0;
      ctx.scene.traverse(o=>{
        if(!(o instanceof THREE.Mesh)||o.material.name!=='viaduct-concrete')return;
        triangles(o,inv,t=>{
          access?.triangle(t,'viaduct');
          if(Math.abs(t.a.z)>20)return;
          deck++;
          assert(!holes.some(h=>h.intersectsTriangle(t)),'viaduct seals stairs');
        });
      });
      assert(deck>0);
    }
  }
  // Derive real walk lanes. Check their complete swept width in world space
  // and verify a vertical foot ray is supported by the rendered triangles.
  let lanes=0;
  for(const floor of slabs){
    const lane=walks[lanes];
    assert(lane&&lane.z1-lane.z0>=8-EPS);
    const ray=new THREE.Raycaster();
    const local=(z:number)=>floor.localToWorld(new THREE.Vector3(lane.x,PLATFORM_TOP/2+.07,z));
    for(let j=0;j<=24;j++){
      ray.set(local(lane.z0+(lane.z1-lane.z0)*j/24),new THREE.Vector3(0,-1,0));
      assert(Math.abs(ray.intersectObject(floor,false)[0]?.distance-.07)<EPS,'walk misses actual floor');
    }
    const a=local(lane.z0).applyMatrix4(inv),b=local(lane.z1).applyMatrix4(inv);
    for(const block of declared)assert(!lineHits(a,b,horizontal(block),.639),'walk overlaps station');
    lanes++;
  }
  assert(distance > (island?3.65:3.68));
  return {name,sign:frame.sign,lanes,access:access?.finish(),posts:poles.length,roofSheets,tris,minX:Number(distance.toFixed(3))};
}

async function check(id:string,low:boolean) {
  const route=structuredClone(ROUTES[id]);
  const service=applyService(route,route.services?.find(s=>s.id==='local')?.id);
  const scene=new THREE.Scene(), track=buildTrack(route);
  const ctx={route,service,track,scene,events:new EventBus(),camera:new THREE.PerspectiveCamera(),
    rng:createRng(12345),env:createEnvironment(scene),cameraMode:'cab',
    renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},
    state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as GameContext;
  const names=selected.filter(n=>route.stations.some(s=>s.name===n));
  await Promise.all([loadEntries(ctx,low),loadNorth(ctx,low),loadSeating(ctx,low),loadOsmFor(route)]);
  buildTerrain(ctx);
  buildStructures(ctx);
  buildCatenary(ctx);
  buildStations(ctx);
  finishNorth(ctx);
  installSeating(ctx);
  scene.updateMatrixWorld(true);
  const result=[];
  for(const name of names) {
    const slabs:Slab[]=[];
    scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.BoxGeometry
      &&o.userData.platformStation===name)slabs.push(o as Slab);});
    if(missing){
      assert(!stationPilot(scene,name)&&!scene.getObjectByName('StationPilot_'+name));
      assert(slabs.length>0&&slabs.every(f=>f.geometry.index&&f.geometry.index.count===36));
    }else result.push(stationGeometry(ctx,name,slabs,low));
  }
  const boarding=!missing&&/^(namba-izumisano|izumisano-namba)$/.test(id)?checkBoarding(ctx,names,plans):[];
  console.log(JSON.stringify({id,low,missing,result,boarding}));
  // The detailed mullion projects 9 mm farther than the simple shell.
  // Both must clear the entire band, with identical floor lanes and boarding.
  return {result:result.map(({tris,minX,...rest})=>rest),boarding};
}
const ids=process.argv.length>2?process.argv.slice(2):Object.keys(ROUTES).filter(id=>
  ROUTES[id].stations.some(s=>selected.includes(s.name as Name)));
for(const id of ids){
  const full=await check(id,false);
  assert.deepEqual(await check(id,true),full,id+' quality changed geometry clearance or boarding');
}
missing=true;
await check('namba-izumisano',false);
console.log(JSON.stringify({verified:ids.length,qualities:2,failedAssetFallback:true}));
