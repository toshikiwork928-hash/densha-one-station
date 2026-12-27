import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {ROUTES} from '../src/route';
import {observeReservedRoad,onPavement} from '../src/world/road-verge';
import {loadNorth,finishNorth,hasNorthPart} from '../src/world/north/field';
import {readFieldGlb} from '../src/world/field/hamadera';
import {registerForest,finishForest} from '../src/world/field/vegetation';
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
import {runningLines} from '../src/debug/clearance';
const low=!!process.env.LITE;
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

async function install(ctx:GameContext){
  offline();
  await loadNorth(ctx,low);
  assert(hasNorthPart(ctx.scene,'NM_Parks'),'missing actual Namba scenery');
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
const canonical=nambaFrame(c)!;
const frame=sectionFrame(namba,c.route)!;
assert(canonical&&frame&&paths.length);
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
    assert.equal(result.rows.length,30);
    assert.equal(result.issues.length+result.edges.length,0);
  }
  if(process.env.WALKS==='only')process.exit(0);
}
if(process.env.ROOTS){
  const roots=forestPass(c,()=>rootTest(c,canonical,low));
  writeFileSync(stem+'-roots.json',JSON.stringify(roots));
  console.log('plants',id,JSON.stringify({...roots,items:roots.items.length,issues:roots.issues.length}));
  if(process.env.STRICT)assert.equal(roots.issues.length,0);
  if(process.env.ROOTS==='only')process.exit(0);
}
const report=volumes(c,canonical,paths);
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
if(!process.env.NO_GAUGE){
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
