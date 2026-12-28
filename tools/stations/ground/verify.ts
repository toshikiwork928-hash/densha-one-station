// Run via node tools/stations/ground/check.mjs. Uses distributed, compressed GLB accessors
// and the production path finder. The browser run separately decodes textures.
import assert from 'node:assert/strict';
import { box, horizontal, triangles, checkBoarding } from '../exercise';
import { accessProbes } from './access';
import { checkCrossing, checkSeating, landingJoin } from './passages';
import { fixtureCheck,checkLighting } from './fixtures';
import { contacts } from './contacts';
import { readRecord, recordedBoarding } from './arrivals';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { GameContext } from '../../../src/core/context';
import { EventBus } from '../../../src/core/events';
import { createRng } from '../../../src/core/rng';
import { ROUTES } from '../../../src/route';
import { buildTrack } from '../../../src/route/track';
import { createEnvironment } from '../../../src/env/environment';
import { applyService, trackSpan } from '../../../src/route/service';
import { buildCatenary, catenaryPoles } from '../../../src/world/catenary';
import { loadEntries } from '../../../src/world/field/station-entries';
import { groundStation } from '../../../src/world/field/ground-stations';
import { loadSouth } from '../../../src/world/field/south';
import { buildCrossings } from '../../../src/world/crossings';
import { loadNorth, finishNorth } from '../../../src/world/north/field';
import { loadSeating, installSeating } from '../../../src/world/field/seating';
import { buildStructures } from '../../../src/world/structures';
import { buildTerrain } from '../../../src/world/terrain';
import { loadOsmFor } from '../../../src/world/osm-town';
import { buildBackdrop } from '../../../src/world/scenery';
import { buildStations } from '../../../src/world/stations';
import { buildSigns } from '../../../src/world/signs';
import { PLATFORM_TOP } from '../../../src/world/platform-level';
import { platformClearance, lineHits } from '../../../src/world/platform-clearance';
import plans from '../../../src/world/field/ground-stations.json';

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
    if(missing&&/^station-(senshu|kyoshi)/.test(file))return new Response('',{status:404});
    assert(/^[a-z0-9-]+[.]glb[.]gz$/.test(file),file);
    return new Response(readFileSync('src/world/field/'+file));
  },
});
type Slab = THREE.Mesh<THREE.BoxGeometry>;
type Name = keyof typeof plans;
const selected = ['忠岡','和泉大宮','孝子'] as const;
const EPS=.0005;

const main=(id:string)=>/^(namba-izumisano|izumisano-namba|izumisano-wakayamako(-up)?)$/.test(id);

// Verify full sheet coverage between the actual masts, including the westward slope.
function flashingCheck(name:Name,group:THREE.Object3D,poles:THREE.Vector3[]){
  const plan=plans[name];
  const strip=group.getObjectByName('Shell_'+plan.strips[0][0]);
  assert(strip instanceof THREE.InstancedMesh);
  strip.geometry.computeBoundingBox();
  const m=new THREE.Matrix4(), bounds=new THREE.Box3();
  let count=0;
  for(const row of plan.strips){
    const [side,from,to,offset,width,r]=row.slice(2).map(Number);
    const pieces=poles.filter(p=>Math.abs(p.x-side*offset)<width&&p.z+r>from&&p.z-r<to)
      .map(p=>[Math.max(from,p.z-r),Math.min(to,p.z+r)]);
    for(let i=0;i<strip.count;i++){
      strip.getMatrixAt(i,m);
      bounds.copy(strip.geometry.boundingBox!).applyMatrix4(m);
      if(Math.sign(bounds.min.x)!==side)continue;
      assert(Math.abs(bounds.min.x-(side*offset-width))<EPS&&Math.abs(bounds.max.x-(side*offset+width))<EPS);
      assert(m.determinant()>0&&bounds.min.y>4.4&&bounds.max.y<5.1);
      pieces.push([bounds.min.z,bounds.max.z]);count++;
    }
    let cursor=from;
    for(const [a,b] of pieces.sort((a,b)=>a[0]-b[0])){
      assert(b>a&&Math.abs(a-cursor)<EPS,'gap or duplicate sheet '+[side,a,cursor]);
      cursor=b;
    }
    assert(Math.abs(cursor-to)<EPS);
  }
  assert(count===strip.count&&count>0);
  return count;
}
function stationGeometry(ctx:GameContext,name:Name,slabs:Slab[],low:boolean) {
  const group=ctx.scene.getObjectByName('StationPilot_'+name);
  assert(group && group.visible);
  const seats=contacts(ctx.scene,group,name,slabs);
  const fixtures=main(ctx.route.id)?fixtureCheck(ctx,group,name):undefined;
  const frame=groundStation(ctx.scene,name)!;
  for(const f of slabs){
    const {width,height,depth}=f.geometry.parameters;
    assert(Math.abs(width-5.06)<EPS&&height===PLATFORM_TOP&&Math.abs(depth-(name==='孝子'?145:220))<EPS);
  }
  const inv=group.matrixWorld.clone().invert(), length=name==='孝子'?145:220,axis=2;
  assert.equal(group.children.filter(m=>m.name.startsWith('Detail_')).length,low?0:plans[name].pieces.length);
  const track=trackSpan(ctx.route,frame.s);
  const out=track.map(x=>ctx.track.at(frame.s,x,0).applyMatrix4(inv).x).sort((a,b)=>a-b);
  assert(Math.abs(out[0]+axis)<EPS && Math.abs(out[1]-axis)<EPS);
  assert.equal(slabs.length,2);
  // The protected strip includes the entire slab, not just the chosen stop.
  const poles=catenaryPoles(ctx.scene).map(p=>ctx.track.at(p.s,p.lat,0).applyMatrix4(inv))
    .filter(p=>Math.abs(p.z)<length/2+1);
  const roofSheets=flashingCheck(name,group,poles);
  const poleBoxes=poles.map(p=>box(p.x,3.55,p.z,.49,6.9,.49));
  const limits = [-axis,axis].flatMap(x=>[
    box(x,2.74,0,3.0,5.48,length), // rolling stock and sills
    // Enforce the wider structure gauge used by src/debug/clearance.ts on the
    // added mesh only. Rail datum .38, limits .40 / 1.15 / 4.50 above it.
    box(x,1.155,0,3.10,.75,length),
    box(x,3.205,0,3.80,3.35,length),
    box(x+Math.sign(x)*2.574,PLATFORM_TOP+1.065,0,2.14,1.969,length),
  ]);
  const declared = plans[name].obstacles.map(row=>{
    const [x,z,w,d]=row.slice(1).map(Number);
    return box(x,PLATFORM_TOP+1.065,z,w+.002,1.976,d+.002);
  });
  const swept=slabs.map(f=>box(0,1.065+PLATFORM_TOP/2,0,
    f.geometry.parameters.width-.001,1.969,length-.001).applyMatrix4(inv.clone().multiply(f.matrixWorld)));
  let tris=0, distance=Infinity;
  const sample=new THREE.Box3(), minY=PLATFORM_TOP+.08, maxY=PLATFORM_TOP+2.05;
  const hits=new Set<string>();
  const access=main(ctx.route.id)?accessProbes(name):undefined;
  // Remove only the fresh proxy when enumerating fixtures already on the slab.
  // Restoring it before we ask for the real walk lane is important.
  const crossing=name==='孝子'&&access?checkCrossing(ctx,inv,access):undefined;
  const landing=name==='孝子'?landingJoin(ctx,group,inv):undefined;
  const proxy=group.getObjectByName('StationFootprint_'+name)!;
  group.remove(proxy);
  const existing=platformClearance(ctx);
  group.add(proxy);
  const clearance=platformClearance(ctx);
  // Confirm that the production walk/boarding code actually receives the
  // envelopes in slab coordinates. Counting the source JSON alone is not enough.
  const delivered=slabs.flatMap(f=>{
    const current=clearance.obstacles(f);
    assert.equal(current.length-existing.obstacles(f).length,plans[name].obstacles.filter(o=>Number(o[1])*(f.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).x)>0).length);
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
  const furniture=checkSeating(ctx,name,slabs,inv,clearance,access);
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
    if(!(mesh instanceof THREE.Mesh)||mesh===proxy)continue;
    assert(mesh.visible,name+' hidden station mesh '+mesh.name);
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
  assert(!hits.size,name+' '+[...hits].slice(0,14).join(' '));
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
  assert(distance>3.68);
  return {name,sign:frame.sign,seats,fixtures,furniture,crossing,landing,lanes,access:access?.finish(),posts:poles.length,roofSheets,tris,minX:Number(distance.toFixed(3))};
}

const records=process.argv[2]==='--arrivals' ? process.argv.slice(3).map(readRecord) : undefined;
async function check(id:string,low:boolean) {
  const route=structuredClone(ROUTES[id]);
  const service=applyService(route,route.services?.find(s=>s.id==='local')?.id);
  const scene=new THREE.Scene(), track=buildTrack(route);
  const ctx={route,service,track,scene,events:new EventBus(),camera:new THREE.PerspectiveCamera(),
    rng:createRng(12345),env:createEnvironment(scene),cameraMode:'cab',
    envState:{timeOfDay:'noon',weather:'clear',intensity:.6},
    renderer:{shadowMap:{enabled:false},capabilities:{getMaxAnisotropy:()=>1}},
    state:{train:{s:route.startS}},light:{night:0,tunnel:0}} as GameContext;
  const names=selected.filter(n=>route.stations.some(s=>s.name===n));
  await Promise.all([loadEntries(ctx,low),loadSouth(ctx,low),loadNorth(ctx,low),loadSeating(ctx,low),loadOsmFor(route)]);
  buildTerrain(ctx);
  buildStructures(ctx);
  buildCatenary(ctx);
  // As in buildWorld, the backdrop consumes the route RNG before waiting passengers.
  buildBackdrop(ctx);
  if(records)buildSigns(ctx);
  buildStations(ctx);
  if(names.includes('孝子'))buildCrossings(ctx,{activeSpans:()=>[]} as never,new Map());
  finishNorth(ctx);
  installSeating(ctx);
  scene.updateMatrixWorld(true);
  if(records) {
    recordedBoarding(ctx,records.filter(r=>r.route===id&&r.low===low));
    return;
  }
  if(main(id))checkLighting(ctx,names,missing);
  const result=[];
  for(const name of names) {
    const slabs:Slab[]=[];
    scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.geometry instanceof THREE.BoxGeometry
      &&o.userData.platformStation===name)slabs.push(o as Slab);});
    if(missing){
      assert(!groundStation(scene,name)&&!scene.getObjectByName('StationPilot_'+name));
      assert(slabs.length>0&&slabs.every(f=>f.geometry.index&&f.geometry.index.count===36));
    }else result.push(stationGeometry(ctx,name,slabs,low));
  }
  const boarding=!missing&&main(id)?checkBoarding(ctx,names,plans,2):[];
  for(const r of boarding)assert(r.moving>0,id+' '+r.name+' no boarding movement');
  console.log(JSON.stringify({id,low,missing,result,boarding}));
  // Both must clear the entire band, with identical floor lanes and boarding.
  return {result:result.map(({tris,minX,...rest})=>rest),boarding};
}
if(records){
  assert(records.length,'--arrivals needs the checks.json files from drive.py');
  const groups=new Set<string>();
  for(const {route,low} of records) {
    assert(main(route));
    const group=route+'/'+low;
    if(groups.has(group))continue;
    groups.add(group);
    await check(route,low);
  }
  console.log(JSON.stringify({menuRuns:records.length,groups:groups.size}));
}else{
  const ids=process.argv.length>2?process.argv.slice(2):Object.keys(ROUTES).filter(id=>
    ROUTES[id].stations.some(s=>selected.includes(s.name as Name)));
  for(const id of ids){
    const full=await check(id,false);
    assert.deepEqual(await check(id,true),full,id+' quality changed geometry clearance or boarding');
  }
  missing=true;
  if(ids.some(id=>ROUTES[id].stations.some(s=>s.name==='忠岡')))await check('namba-izumisano',false);
  if(ids.some(id=>ROUTES[id].stations.some(s=>s.name==='孝子')))await check('izumisano-wakayamako',true);
  console.log(JSON.stringify({verified:ids.length,qualities:2,failedAssetFallback:true}));
}
