// Preserve the pre-existing neighbourhoods when the northern parcels change.
// This uses the real OSM/GLB assembly and vegetation fixture in each checkout.
// Only counts of skipped random draws go into the game. No meshes or positions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const ids=['airport-namba','airport-namba-up','izumisano-namba','kishiwada-namba',
  'namba','namba-izumisano','namba-kishiwada-up','namba-up'];
const through=ids.filter(id=>!['namba','namba-up'].includes(id));
const fallback=process.env.WITHOUT_HAMADERA==='1';
const [mode,source,target,quality='pc',...subset]=process.argv.slice(2);
assert(source&&target,'lottery.mjs reference|local|write|check SOURCE CACHE [pc|low] [ROUTES...]');
const cache=resolve(target), project=resolve(source);
const file=resolve('node_modules/.cache/namba-lottery-'+process.pid+'.mjs');
const table=resolve('src/world/north/namba-streams.json');
const path=(id,kind=mode,bare=fallback)=>resolve(cache,id+'-'+kind+'-'+quality+(bare?'-fallback':'')+'.json');
const read=(id,kind,bare)=>JSON.parse(readFileSync(path(id,kind,bare),'utf8'));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert(['reference','local','write','check'].includes(mode)&&['pc','low'].includes(quality));
if(mode==='write'){
  assert.equal(quality,'pc');
  function schedule(id,bare){
    const a=read(id,'reference',bare),b=read(id,'local',bare);
    assert.equal(a.cut,b.cut);assert.equal(a.rev,b.rev);
    return {outside:a.plan,inside:b.plan,capacity:a.capacity,foliage:a.foliage};
  }
  const rows=ids.map(id=>{
    const value=schedule(id,false);
    if(through.includes(id))value.withoutHamadera=schedule(id,true);
    return JSON.stringify(id)+':'+JSON.stringify(value);
  });
  writeFileSync(table,'{\n'+rows.join(',\n')+'\n}\n');
  process.exit(0);
}
mkdirSync(cache,{recursive:true});
process.chdir(project);

function measure(id,frame){
  const cut=frame.mapS(8240),rev=frame.rev,inside=s=>rev?s<=cut:s>=cut;
  const selected=s=>inside(s)===(mode==='local');
  const plan=[[],[],[],[]],samples=[[],[],[],[]],row=[0,0,0,0],entries=[],trees=[],foliage=[];
  const planSkip=(a,index,count)=>{if(count)a.push(index,count)};
  let skip=0,active=true,previous=-1,capacity=0,lots,faces,spots,continuation;
  return {
    // Plots use their own generator. Facades, mapped areas and avenues share one.
    start(pass,s){
      if(pass===1&&previous!==pass)skip=0;
      previous=pass;
      active=selected(s);
      if(active){planSkip(plan[pass],row[pass]++,skip);skip=0}
    },
    draw(source){
      const x=source();
      if(active)samples[previous].push(x);
      else skip++;
      return x;
    },
    buildings(rows,filler){
      lots=filler.filter(x=>!inside(x[0]));
      faces=rows.filter(x=>!inside(x[0]));
    },
    forest(mapped,limit){
      if(mapped.length>=limit)capacity=mapped.filter(x=>inside(x.s)).length;
    },
    plants(all){
      spots=all.filter(t=>!inside(t.s));
      let index=0,gap=0;
      for(const t of all){
        if(inside(t.s)){
          assert(!t.small&&t.grove===undefined,'Unexpected plant category in Namba');
          gap+=2; // model and yaw
        }else{planSkip(foliage,index++,gap);gap=0}
      }
      planSkip(foliage,index,gap);
    },
    tree(s,l,yaw,k,height,size){
      if(!inside(s))trees.push([s,l,yaw,k,height,size.x,size.y,size.z]);
    },
    next(value){continuation=value},
    save(){
      for(const x of [lots,faces,spots,continuation])assert.notEqual(x,undefined);
      for(const x of [lots,faces,spots,trees]){assert(x.length);entries.push([x.length,digest(x)])}
      // Empty street passes occur when the mapped vegetation uses the whole budget.
      assert(samples[0].length&&samples[1].length&&samples[2].length);
      const draws=samples.map(list=>[list.length,digest(list)]);
      const check={entries,continuation,draws};
      if(mode==='check')assert.deepEqual(check,read(id,'reference').check,id+' changed outside Namba');
      writeFileSync(path(id),JSON.stringify({cut,rev,plan,capacity,foliage,check}));
      console.log(mode,quality,id,'outside',entries.map(x=>x[0]).join('/'),'slots',capacity);
    },
  };
}
globalThis.traceNamba=(id,frame)=>globalThis.nm=measure(id,frame);

// Fail loudly if either checkout changes the sampled loops.
function instrument(path){
  let src=readFileSync(path,'utf8');
  function change(key,repl){
    assert.equal(src.split(key).length,2,path+' missing or duplicate '+key);
    src=src.replace(key,()=>repl);
  }
  const after=(key,stmt)=>change(key,key+'\n'+stmt+'\n');
  if(path.endsWith('osm-town.ts')){
    if(mode==='local')change('const streams=townStreams(route,shichido);','const streams=undefined;');
    after('const shichido = sectionFrame(namba, route);','traceNamba(route.id,shichido);');
    for(const seed of [777,4242])change('createRng('+seed+')','(()=>{const r=createRng('+seed+');return ()=>nm.draw(r)})()');
    after('for (const sd of [-1, 1]) for (let cs = S0 + 6; cs < S1; cs += 12) {','nm.start(0,cs);');
    after('for (const row of buildings) {','nm.start(1,row[0]);');
    after('const mappedStart = trees.length;','nm.buildings(buildings,filler);');
    after('for (const { type, pts } of treeAreas) {','nm.start(2,pts[0]);');
    after('const street:TreeSpot[]=[];','nm.forest(trees.slice(mappedStart,mappedStart+nT),TREE_MAX);');
    after('const priority = mainland(ts) && gap(ts,tl)<=122;','nm.start(3,ts);');
  }else if(path.endsWith('namba-streams.ts')){
    // Observe the values actually consumed in the active row, after the gap.
    if(mode==='check')change('=>(near(s)?local:outer)[i]();',
      '=>{const source=(near(s)?local:outer)[i]();return ()=>nm.draw(source)};');
  }else if(path.endsWith('scenery.ts')){
    if(mode==='local')change('const paletteStreams=osm?treeStreams(route,rng):undefined;','const paletteStreams=undefined;');
    after('const put = (model: PreparedModel, s: number, lat: number, yaw: number, k: number, y?: number, spot?: TreeSpot) => {',
      'if(spot)nm.tree(s,lat,yaw,k,y,model.size);');
  }else{
    if(fallback)change('loadHamadera(c,low)','Promise.resolve()');
    after('finishKoya(c,[]);finishNorth(c);','nm.plants(town.trees);');
    after('placeScenery(c,southLandscape(c)??prepareSceneryModels({}),town.trees,water);',
      'nm.next(c.rng());nm.save();releaseOsmData();return;');
  }
  return {contents:src,loader:'ts'};
}
await build({entryPoints:['tools/vegetation/audit.ts'],absWorkingDir:project,bundle:true,platform:'node',
  format:'esm',outfile:file,loader:{'.css':'empty'},external:['three'],plugins:[{name:'namba-count',setup(b){
    b.onLoad({filter:/\/(world\/(osm-town|scenery|north\/namba-streams)|vegetation\/audit)\.ts$/},args=>instrument(args.path));
  }}]});
const routes=fallback?through:ids;
assert(subset.every(id=>routes.includes(id)));
process.argv=[process.argv[0],file,quality,...(subset.length?subset:routes)];
try{await import(file)}finally{unlinkSync(file)}
