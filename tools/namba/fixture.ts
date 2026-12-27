import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ROUTES} from '../src/route';
import {observeReservedRoad,onPavement} from '../src/world/road-verge';
import {loadNorth,finishNorth} from '../src/world/north/field';
import {readFieldGlb,loadHamadera} from '../src/world/field/hamadera';
import {hamaderaFrame} from '../src/world/field/placement';
import {loadIshizuShore,installIshizuShore} from '../src/world/field/ishizu-shore';
import {loadIshizuBridge} from '../src/world/field/ishizugawa';
import {loadGardenTrees} from '../src/world/field/garden-trees';
import {loadEntries} from '../src/world/field/station-entries';
import {loadSouth} from '../src/world/field/south';
import {loadKoya} from '../src/world/field/koya';
import {registerForest,finishForest,hasForest} from '../src/world/field/vegetation';
import {loadSeating,installSeating} from '../src/world/field/seating';
import {nambaFrame} from '../src/world/namba-frame';
import {sectionFrame} from '../src/world/section-frame';
import {offline} from '@offline';
import {volumes,clearance,walkers} from '@test';
import {pairs} from '@pairs';
import {sweep} from '@sweep';
import {testTies} from '@tie-check';
import {bladeTest} from '@blade-check';
import {rangeTest} from '@range-check';
import {rootTest} from '@root-check';
import {shelterTest} from '@shelter-check';
import {endTest,longEdges} from '@end-check';
import {yardTest} from '@yard-check';
import {buildPilotWindows} from '../src/world/scenery-pilot-static-windows';
import {takePilotStreets} from '../src/world/scenery-pilot-motion';
import {runningLines} from '../src/debug/clearance';
const low=!!process.env.LITE;
const release=process.argv.includes('--reference');
if(release){
  for(const key of ['PAIRS','WALKS','ENDS','ROOTS','SWEEP','PROJECTION','SHELTERS','TIES','SIGN_CYCLE','FACADES'])
    assert(!process.env[key],key+' requires the new assets');
}
// Exercise the registered forest listener in isolation. Other listeners
// need a real WebGL renderer and are driven in the browser by lod.js.
const forestEvents=new EventBus();
function forestPass<T>(ctx:GameContext,run:()=>T){
  if(!process.env.ROOTS)return run();
  // The road and parking index is a WeakMap keyed by the original
  // GameContext. Change only the event sink, never the context identity.
  assert(paths.some(p=>p.points.length>1&&onPavement(ctx,p.points[0],.03)),'empty pavement index');
  const bus=ctx.events;
  ctx.events=forestEvents;
  try{return run()}finally{ctx.events=bus}
}
const out=process.env.OUT??'node_modules/.cache/namba';
mkdirSync(out,{recursive:true});

// On a through service the Hamadera replacement changes the road mask
// upstream of Namba. This can change the sequence of infill plots even
// beyond Sakai. Keep the original isolated run as a failure-path check.
const connected=!!process.env.CONNECTIONS;
let shore;
async function install(ctx:GameContext){
  if(connected){
    // Use the same image stubs as tools/vegetation/audit.ts. Some of the
    // connected kits require the texture object even in a geometry pass.
    const loaded=new Set<string>(),fetch0=globalThis.fetch;
    Object.assign(globalThis,{self:globalThis,innerHeight:low?798:650,innerWidth:low?393:1100,
      matchMedia:()=>({matches:low}),createImageBitmap:async()=>({width:4,height:4}),
      fetch:async(u:any)=>{
        if(u instanceof URL&&u.protocol==='file:'){
          const file=u.pathname.split('/').pop()!;
          assert(/^[a-z0-9-]+\.glb\.gz$/.test(file),file);
          const data=readFileSync('src/world/field/'+file);
          loaded.add(file);
          return new Response(data);
        }
        assert(String(u.url??u).startsWith('blob:'),'unexpected remote access');
        return fetch0(u);
      }});
    THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
    ctx.renderer={capabilities:{getMaxAnisotropy:()=>4},domElement:{height:low?798:650}};
    const warnings=[],warn=console.warn;
    console.warn=(...args)=>{warnings.push(args.join(' '));warn(...args)};
    try{
      [shore]=await Promise.all([
        loadIshizuShore(ctx,low),loadGardenTrees(ctx,low),loadEntries(ctx,low),
        loadHamadera(ctx,low),loadSeating(ctx,low),loadIshizuBridge(ctx,low),
        loadNorth(ctx,low),loadSouth(ctx,low),loadKoya(ctx,low)
      ]);
    }finally{console.warn=warn}
    assert.deepEqual(warnings,[]);
    assert(hasForest(ctx.scene));
    assert(hamaderaFrame.has(ctx.route)&&ctx.scene.getObjectByName('Hamadera_2021'));
    assert(shore&&ctx.scene.getObjectByName('Ishizugawa_2021'));
    const expected=['ishizu-shore','garden-trees','station-entries','hamadera',
      'platform-bench','ishizu-bridge','north-city','namba-city','koya'];
    if(ctx.route.airportBridge)expected.push('south','kix');
    for(const key of expected)assert(loaded.has(key+(low?'-lite':'')+'.glb.gz'),key);
    console.log('connections',ctx.route.id,JSON.stringify([...loaded].sort()));
    return;
  }
  offline();
  await loadNorth(ctx,low);
  await loadSeating(ctx,low);
  const flora = new Map();
  const canopy=await readFieldGlb(new URL('koya'+(low?'-lite':'')+'.glb.gz',import.meta.url));
  canopy.traverse(o=>{if(o.isMesh)flora.set(o.name,o)});
  assert(flora.has('Shell_Tree')&&flora.has('Shell_Leaves'));
  registerForest(ctx.scene,flora,low);
}
function layer(ctx:GameContext,name:string,fn:()=>void){
  const n=ctx.scene.children.length;fn();
  for(const root of ctx.scene.children.slice(n))root.traverse(o=>o.userData.qaLayer=name);
}
const id=process.argv[2]??'namba';
const svc=process.argv[3]??'southern';
const c=context(ROUTES[id]);
c.service=applyService(c.route,svc);
const paths=[];
const stop=observeReservedRoad(c,(points,width)=>paths.push({points:points.map(p=>({...p})),width}));
await build(c);
stop();c.scene.updateMatrixWorld(true);
// Check installation, not just availability in the kit. A failure to
// load the new file must never masquerade as a valid candidate trial.
const placed=!!c.scene.getObjectByName('North_Shell_NM_Parks');
assert(placed!==release,'wrong site for this revision');
if(release)assert(c.scene.getObjectByName('North_Shell_Bridge'),'missing released north kit');
const canonical=nambaFrame(c)!;
const frame=sectionFrame(namba,c.route)!;
assert(canonical&&frame&&paths.length);
if(process.env.FACADES) {
  // These overlays are normally built when the game's improved scenery is
  // enabled, after the town and stations. Include the actual submitted mesh
  // geometry in the static cross-sections and paired triangle tests.
  const detail = new THREE.Group();
  buildPilotWindows(c, detail);
  const roads = takePilotStreets(c);
  const streets = roads.filter(r => !r.road.platformSide).length;
  const plan = JSON.parse(readFileSync('src/world/north/namba-appearance.json', 'utf8'))[id];
  const table = !hamaderaFrame.has(c.route) && plan.withoutHamadera || plan;
  assert.equal(streets, table.street[0], 'street selection changed at world assembly');
  const counts: Record<string, number> = {};
  let orphaned = 0;
  detail.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    mesh.userData.qaPair = 'town';
    mesh.userData.qaLayer = 'town';
    const { index, attributes: { position } } = mesh.geometry;
    counts[mesh.name] = (counts[mesh.name] ?? 0) + (index?.count ?? position.count) / 3;
    if (mesh.name === 'glass') {
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getX(i)) < 4 && Math.abs(position.getZ(i)) < 4) orphaned++;
      }
    }
  });
  const panes = counts.glass / 2, hidden = table.window[0] - panes;
  console.log('facades', id, JSON.stringify({ low, connected, streets, platforms: roads.length - streets,
    counts, panes, hidden, orphaned }));
  assert(panes > 0 && Number.isInteger(panes) && hidden >= 0 && counts['roof-plant'] > 0);
  assert.equal(orphaned, 0, 'unexpected window at the rail origin');
  c.scene.add(detail);
  c.scene.updateMatrixWorld(true);
}
if(process.env.SIGN_CYCLE){
  // TOP first constructs one service, then replaces its signs after
  // finishNorth has disposed the construction kit. A single assembly
  // cannot detect loss of the platform mount on the second service.
  const ids=c.route.services!.map(s=>s.id);
  const others=ids.filter(k=>k!==svc);
  assert(ids.includes(svc)&&others.length>0);
  const samples=[];
  for(const event of ['serviceChange','reset'] as const){
    const first=c.scene.getObjectByName('stopSigns')!.children[0];
    for(const id of [...others,svc]){
      c.service=applyService(c.route,id);
      assert.equal(c.service?.id,id);
      if(event==='reset')c.events.emit('reset',{});
      else c.events.emit('serviceChange',{service:c.service!});
      c.scene.updateMatrixWorld(true);
      const {footed,grounded,westGap}=endTest(c,canonical);
      samples.push({event,id,footed,grounded,westGap});
    }
    assert.notEqual(c.scene.getObjectByName('stopSigns')!.children[0],first,'no sign rebuild');
  }
  assert.equal(samples.length,2*ids.length);
  assert.deepEqual(samples.slice(ids.length).map(({event,...s})=>s),
                   samples.slice(0,ids.length).map(({event,...s})=>s));
  console.log('mounts',id,JSON.stringify({low,samples}));
  process.exit(0);
}
if(process.env.BAND){
  console.log('paving',id,JSON.stringify(longEdges(c,canonical)));
  if(process.env.BAND==='only')process.exit(0);
}
if(process.env.PROJECTION){
  // Recover the real assembly transforms. Never infer them from the
  // camera orientation, and never relocate a model to fit a photograph.
  const tr=canonical.track;
  const parts={},rails=[],marks={};
  for(const [key,s,l,h] of JSON.parse(readFileSync(process.env.PROJECTION,'utf8')))
    marks[key]=tr.at(s,l,h).toArray();
  const near=[tr.at(9790,17,0),tr.at(9640,8,0)];
  const m=new THREE.Matrix4(),a=new THREE.Vector3(),b=new THREE.Vector3();
  c.scene.traverse(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh&&o.name.startsWith('North_Shell_NM_')){
      const rows=parts[o.name.slice(6)]??=[];
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);rows.push(m.premultiply(o.matrixWorld).toArray());
      }
    }
    if(o.material?.name!=='running-rails'||o.isInstancedMesh)return;
    const p=o.geometry.attributes.position;
    if(!p||p.count%4)return;
    let line=[];
    for(let i=0;i<p.count;i+=4){
      // Each rail profile in extrudeFn has four vertices. Take the
      // midpoint of the 70 mm running surface, not the ballast below it.
      a.fromBufferAttribute(p,i+1).applyMatrix4(o.matrixWorld);
      if(!near.some(v=>v.distanceToSquared(a)<70*70))continue;
      b.fromBufferAttribute(p,i+2).applyMatrix4(o.matrixWorld);
      if(Math.abs(a.distanceTo(b)-.07)>.002||Math.abs(a.y-b.y)>.002)continue;
      a.lerp(b,.5);
      if(line.length&&a.distanceToSquared(b.fromArray(line.at(-1)))>16){
        if(line.length>1)rails.push(line);
        line=[];
      }
      line.push(a.toArray());
    }
    if(line.length>1)rails.push(line);
  });
  assert(parts.Shell_NM_Parks&&parts.Shell_NM_Portal&&rails.length);
  writeFileSync(out+'/projection.json',JSON.stringify({id,service:c.service.id,marks,parts,rails}));
  process.exit(0);
}
if(process.env.ENDS){
  console.log('ends',id,JSON.stringify(endTest(c,canonical)));
  console.log('ballast',id,JSON.stringify(yardTest(canonical)));
  if(process.env.ENDS==='only')process.exit(0);
}
if(process.env.ROOTS||process.env.SHELTERS){
  console.log('shelters',id,JSON.stringify(shelterTest(c,frame)));
  if(process.env.SHELTERS==='only')process.exit(0);
}
if(process.env.TIES){
  console.log('ranges',id,JSON.stringify(rangeTest(c,canonical)));
  console.log('blades',id,JSON.stringify(bladeTest()));
  const result=testTies(c.scene,canonical);
  console.log('faces',id,JSON.stringify(result));
}
const stem=out+'/'+id+'-'+svc+(low?'-lite':'');
if(process.env.WALKS){
  const result=walkers(c,canonical);
  writeFileSync(stem+'-walks.json',JSON.stringify(result));
  console.log('walks',id,result.rows.length,result.bridges.length,result.tests,result.issues.length,result.edges.length);
  if(process.env.STRICT){
    assert.equal(result.bridges.length,2);
    assert.equal(result.rows.length,34);
    assert.equal(result.issues.length+result.edges.length,0);
  }
  if(process.env.WALKS==='only')process.exit(0);
}
if(release&&process.env.STRICT){
  // This street ends outside the station on the public comparison tree.
  // A nearby branch with only some of the additions is not a reference.
  const lane=canonical.track.at(9874.307,-47.17,0);
  assert(!onPavement(c,{x:lane.x,z:lane.z},0),'reference already contains the covered street');
  assert(!c.scene.getObjectByName('nmb-city-corner')&&!c.scene.getObjectByName('North_Shell_NM_CityFront'));
}else if(process.env.ROOTS||process.env.STRICT){
  // Kuramae-dori is below the parking deck. Ground roots and roots
  // without a known height remain blocked, as do all open streets.
  const lane=canonical.track.at(9874.307,-47.17,0);
  const at=(y:number)=>({x:lane.x,z:lane.z,y});
  assert(onPavement(c,{x:lane.x,z:lane.z},0)&&onPavement(c,at(.16),0));
  assert(onPavement(c,at(9.33),0)&&!onPavement(c,at(11.14),0),'underpass planter levels');
  const street=canonical.track.at(9810.3,82,0);
  assert(onPavement(c,{x:street.x,z:street.z,y:11.14},.02),'open road height mask');
  // A flat decal would float away from the curved stair enclosure, or
  // disappear through it. Check each vertex against the actual shell
  // after route reversal and the instanced Blender transform.
  const letters=c.scene.getObjectByName('nmb-city-corner') as THREE.Mesh;
  const front=c.scene.getObjectByName('North_Shell_NM_CityFront');
  assert(letters?.isMesh&&front);
  const {position,normal}=letters.geometry.attributes;
  assert.equal(position.count,34);
  const ray=new THREE.Raycaster(),gaps:number[]=[];
  ray.far=.25;
  for(let i=0;i<position.count;i++){
    const p=new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(letters.matrixWorld);
    const d=new THREE.Vector3().fromBufferAttribute(normal,i).transformDirection(letters.matrixWorld);
    ray.set(p,d.negate());
    const hit=ray.intersectObject(front,false)[0];
    assert(hit&&hit.distance>.025&&hit.distance<.165,'corner sign backing '+i+' '+hit?.distance);
    gaps.push(hit.distance);
  }
  console.log('lettering',id,gaps.length,Math.min(...gaps),Math.max(...gaps));
}
if(process.env.ROOTS){
  const roots=forestPass(c,()=>rootTest(c,canonical,low));
  writeFileSync(stem+'-roots.json',JSON.stringify(roots));
  console.log('plants',id,JSON.stringify({...roots,items:roots.items.length,issues:roots.issues.length}));
  if(process.env.STRICT)assert.equal(roots.issues.length,0);
  if(process.env.ROOTS==='only')process.exit(0);
}
const report=volumes(c,canonical,paths);
if(process.env.STRICT)assert.equal(report.passageSections,release?0:10);
writeFileSync(stem+'-shapes.json',JSON.stringify(report));
console.log('shapes',id,svc,JSON.stringify({...report,issues:report.issues.length,locations:undefined,objects:undefined,streets:undefined,edges:undefined}));
if(process.env.PAIRS){
  const result=pairs(c.scene,canonical);
  writeFileSync(stem+'-pairs.json',JSON.stringify(result));
  console.log('pairs',id,JSON.stringify({...result,counts:undefined,findings:result.findings.length}));
  if(process.env.STRICT)assert.equal(result.findings.length,0);
}
if(process.env.SWEEP){
  const result=sweep(c,canonical,frame);
  writeFileSync(stem+'-sweep.json',JSON.stringify(result));
  console.log('cameras',id,JSON.stringify({...result,hits:result.hits.length}));
  if(process.env.STRICT)assert.equal(result.hits.length,0);
}
if(!release&&!process.env.NO_GAUGE){
  const extra=clearance(c,canonical,frame,runningLines(c),paths);
  writeFileSync(stem+'-gauge.json',JSON.stringify(extra));
  console.log('gauge',id,svc,JSON.stringify({...extra,issues:extra.issues.length}));
  if(process.env.STRICT)assert.equal(extra.issues.length,0);
}
if(!process.env.NO_RAIL){
  const r=await checkClearance(c);
  const s0=frame.mapS(8380),s1=frame.mapS(10034);
  const selected=r.hits.filter(h=>h.s0<=Math.max(s0,s1)&&h.s1>=Math.min(s0,s1));
  console.log('rail',id,svc,r.tris,'triangles',r.points,'samples',r.hits.length,'total',selected.length,'study area');
  writeFileSync(stem+'-rail.json',JSON.stringify({...r,selected}));
  // Platform slopes are inside the broad-phase box. The passenger
  // face below the sill has the same height and offset as the public
  // reference. The stepped volume test above checks actual body space.
  const other=selected.filter(h=>h.minD<1.51||h.h1>1.14);
  console.log('rail outside reference platform band',other.length);
  if(process.env.STRICT)assert.equal(other.length,0);
}
if(process.env.STRICT){
  assert.equal(report.issues.length,0);
  assert.equal(report.edgeCount,0);
}
