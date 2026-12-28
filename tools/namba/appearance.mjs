// Measure the actual game generators before and after the Namba rebuild.
// Preserve existing street, block and window decisions outside the field.
// Usage and isolated/fallback assemblies: docs/namba/qa.md.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const routes=['airport-namba','airport-namba-up','izumisano-namba','kishiwada-namba',
  'namba','namba-izumisano','namba-kishiwada-up','namba-up'];
const through=routes.filter(id=>id!=='namba'&&id!=='namba-up');
const layers=['street','block','window'];
const [mode,source,directory,quality='pc',...only]=process.argv.slice(2);
assert(['reference','local','write','check'].includes(mode)&&directory);
assert(['pc','low'].includes(quality));
const fallback=process.env.WITHOUT_HAMADERA==='1';
const all=fallback?through:routes;
assert(only.every(id=>all.includes(id)));
const folder=resolve(directory),project=resolve(source);
const table=resolve('src/world/north/namba-appearance.json');
const file=(id,phase,bare=fallback,q=quality)=>resolve(folder,
  [id,phase,q,bare?'fallback':'normal'].join('-')+'.json');
const load=(...args)=>JSON.parse(readFileSync(file(...args),'utf8'));

// Every run describes contiguous records in a single stream. Only the
// number of consumed draws and the row at a transition go into the game.
function recipe(before,after,name){
  assert.equal(before.outer.rows,after.outer.rows,name+' changed outside row count');
  const gaps=new Map();
  let index=0;
  for(const run of before.runs){
    if(run.local)gaps.set(index,run.draws);
    else index+=run.rows;
  }
  const plan=[after.size];
  let inside=false,row=0,outer=0,skipped=0;
  for(const run of after.runs){
    if(run.local){
      plan.push(row,-skipped-1);
      skipped=0;row+=run.rows;inside=true;
    }else{
      for(let i=0;i<run.rows;i++){
        const n=gaps.get(outer)??0;
        if(n||inside)plan.push(row,n);
        inside=false;row++;outer++;
      }
      skipped+=run.draws;
    }
  }
  assert.equal(outer,index);
  return plan;
}
function planFor(id,bare){
  const a=load(id,'reference',bare,'pc'),b=load(id,'local',bare,'pc');
  return Object.fromEntries(layers.map(key=>[key,recipe(a[key],b[key],id+'/'+key)]));
}
if(mode==='write'){
  const rows=routes.map(id=>{
    const entry=planFor(id,false);
    if(through.includes(id)){
      const secondary=planFor(id,true);
      if(JSON.stringify(entry)!==JSON.stringify(secondary))entry.withoutHamadera=secondary;
    }
    return JSON.stringify(id)+':'+JSON.stringify(entry);
  });
  writeFileSync(table,'{\n'+rows.join(',\n')+'\n}\n');
  process.exit(0);
}

function stream(){return {rows:0,draws:0,inputs:createHash('sha256'),values:createHash('sha256')}}
function layer(){return {runs:[],size:0,inner:stream(),outer:stream()}}
let entries,near,rowS,slots,position,id;
function record(key,local,input){
  const l=entries[key],s=local?l.inner:l.outer;
  if(l.runs.at(-1)?.local!==local)l.runs.push({local,rows:0,draws:0});
  l.runs.at(-1).rows++;s.rows++;
  s.inputs.update(JSON.stringify(input)+'\n');
  l.size++;
}
function wrap(key,rng){
  return ()=>{
    const x=rng(),l=entries[key],run=l.runs.at(-1);
    const s=run.local?l.inner:l.outer;
    run.draws++;s.draws++;s.values.update(String(x)+'\n');
    return x;
  };
}
globalThis.look={
  wrap,
  start(route){
    id=route;slots=[];position=0;rowS=undefined;near=()=>false;
    entries=Object.fromEntries(layers.map(k=>[k,layer()]));
  },
  axis(axis){const cut=axis.mapS(8240);near=s=>axis.rev?s<=cut:s>=cut},
  row(s){rowS=s},
  block(s,parent,w,d,levels,top){
    rowS=s;
    record('block',near(s),[s,parent.elements,w,d,levels,top]);
  },
  road(r){
    record('street',r.measuredS!==undefined&&near(r.measuredS),
      [r.points,r.width,r.lengths,r.crossGrade,r.platformSide]);
  },
  queue(skip){slots.push([rowS!==undefined&&near(rowS),skip])},
  pane(pane){
    const [local,skip]=slots[position++];
    // A discarded house in the old version queued panes with no parent.
    // The stored balcony flag is sufficient to recover the same draws.
    record('window',local,skip&&Array.isArray(pane)?pane[7]:pane);
  },
  finish(){
    assert.equal(position,slots.length);
    // The last row probes the state immediately after the last road.
    // It must not count towards the size of the roads.
    entries.street.size--;
    for(const [key,layer] of Object.entries(entries)){
      assert(layer.outer.rows>0&&layer.outer.draws>0,id+' '+key);
      for(const stream of [layer.outer,layer.inner]){
        for(const k of ['inputs','values'])stream[k]=stream[k].digest('hex');
      }
      if(mode==='check'){
        const ref=load(id,'reference')[key],local=load(id,'local',fallback,'pc')[key];
        assert.deepEqual(layer.outer,ref.outer,id+' '+key+' changed outside Namba');
        assert.deepEqual(layer.inner,local.inner,id+' '+key+' changed at Namba');
      }
    }
    writeFileSync(file(id,mode),JSON.stringify(entries));
    console.log(mode,quality,id,'outside',layers.map(k=>entries[k].outer.rows-(k==='street'?1:0)).join('/'),
      'inside',layers.map(k=>entries[k].inner.rows).join('/'));
  }
};

function instrument(path){
  let s=readFileSync(path,'utf8');
  function swap(a,b){
    assert.equal(s.split(a).length,2,path+' missing or duplicate '+a);
    s=s.replace(a,()=>b);
  }
  const after=(a,b)=>swap(a,a+'\n'+b+'\n');
  const ref=mode==='reference';
  function random(key,seed){
    const a=ref?'createRng('+seed+')':'const rng = next();';
    swap(a,ref?"look.wrap('"+key+"',"+a+")":"const rng=look.wrap('"+key+"',next());");
  }
  if(path.endsWith('audit.ts')){
    s="import { takePilotStreets } from '../../src/world/scenery-pilot-motion';\n"+
      "import { buildPilotWindows } from '../../src/world/scenery-pilot-static-windows';\n"+s;
    if(fallback)swap('loadHamadera(c,low)','Promise.resolve()');
    swap('const town=buildTown(c),water=waterMaskOf(osmFor(route));',`
      look.start(id);
      buildTown(c);
      buildPilotWindows(c,new THREE.Group());
      takePilotStreets(c,{});
      look.finish();releaseOsmData();return;
    `);
  }else if(path.endsWith('osm-town.ts')){
    after('const shichido = sectionFrame(namba, route);','look.axis(shichido);');
    after('for (const row of buildings) {','look.row(row[0]);');
  }else if(path.endsWith('appearance.ts')){
    if(mode==='local')after('const ordinary = createRng(seed);','return () => ordinary;');
  }else if(path.endsWith('motion.ts')){
    random('street',274683);
    after('bounds: new THREE.Box3().setFromPoints(part) });','paths.at(-1).measuredS=sl[start][0];');
    // Older references appended platform patrols after the real streets.
    // Probe the same first state on either side of that change. A short
    // test road skips the pedestrian lottery just like the old platform.
    const probe = '{width:7,length:56,platformSide:1}';
    if (s.includes('...platformPaths(ctx, clear)')) swap('...platformPaths(ctx, clear)', probe);
    else swap('return selected.map(road => {', 'return [...selected, ' + probe + '].map(road => {');
    after('].map(road => {','look.road(road);');
  }else if(path.endsWith('urban.ts')){
    random('block',403801);
    after('for (const { s, parent, w, d, levels, top } of blocks) {','look.block(s,parent,w,d,levels,top);');
    swap('const material = new THREE.MeshLambertMaterial({ vertexColors: true });','return;');
  }else{
    random('window',73488);
    const project=ref?'const m = (parent ? transform.multiplyMatrices(parent, local) : local).elements;':'if (discarded) { panes.push(balcony); return; }';
    swap(project,(ref?'look.queue(!parent);':'look.queue(discarded);')+'\n'+project);
    if(ref)after('of panes) {','look.pane([x,y,z,yaw,width,height,lamp,balcony]);');
    else after('for (const slot of panes) {','look.pane(slot);');
    swap('const material = { glass: windowMaterial(ctx)','return;const material = { glass: windowMaterial(ctx)');
  }
  return {contents:s,loader:'ts'};
}
mkdirSync(folder,{recursive:true});
mkdirSync('node_modules/.cache',{recursive:true});
const bundle=resolve('node_modules/.cache/namba-appearance-'+process.pid+'.mjs');
process.chdir(project);
await build({entryPoints:['tools/vegetation/audit.ts'],absWorkingDir:project,bundle:true,platform:'node',
  format:'esm',outfile:bundle,loader:{'.css':'empty'},external:['three'],plugins:[{name:'appearance-probe',setup(b){
    b.onLoad({filter:/\/(world\/(osm-town|north\/appearance|scenery-pilot-(motion|urban|static-windows))|vegetation\/audit)\.ts$/},a=>instrument(a.path));
  }}]});
process.argv=[process.argv[0],bundle,quality,...(only.length?only:all)];
try{await import(bundle)}finally{unlinkSync(bundle)}
