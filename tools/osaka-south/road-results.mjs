// verify:road-scene prints three examples but writes all coordinates when
// --field-probes is active. Compare all original checks, not the examples.
import assert from 'node:assert/strict';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const [source,candidate,beforeLog,afterLog,summary]=process.argv.slice(2);
if(!source)throw Error('node tools/osaka-south/road-results.mjs /path/to/reference [candidate [old.log new.log results.csv]]');
const results=new Map();
// This is the only missing probe at 24b3bbe on the five station pairs.
// Compare the FULL original coordinates before accepting its removal.
const junction={x:-16523.71802523238,y:.102,z:-16137.648137420138,label:'major/bridge path'};
const bundle=resolve('node_modules/.cache/osaka-road-'+process.pid+'.mjs');
await build({stdin:{contents:`
  import { ROUTES } from './src/route';
  import { buildTrack } from './src/route/track';
  import { nambaFrame } from './src/world/namba-frame';
  export function axis(id) {
    const route=ROUTES[id],track=buildTrack(route);
    const head=nambaFrame({route,track,state:{train:{s:0}}});
    const points=[],line=[];
    for(let i=3210;i<=8440;i+=2)points.push(head.track.trackAt(i));
    for(let i=0;i<track.length;i+=2)line.push(track.trackAt(i));
    return {points,line,stations:route.stations};
  }
`,resolveDir:process.cwd(),loader:'ts'},outfile:bundle,bundle:true,
  platform:'node',packages:'external',format:'esm'});
try{
  const {axis}=await import(pathToFileURL(bundle));
  for(const id of ['namba-izumisano','izumisano-namba','namba-kishiwada-up','kishiwada-namba','airport-namba','airport-namba-up']){
    const file=dir=>JSON.parse(readFileSync(resolve(dir,'node_modules/.cache/'+id+'-field.json'),'utf8'));
    const original=file(source);
    const {holes,blocks}=candidate?file(candidate):original;
    if(candidate){
      const corrected=id==='kishiwada-namba';
      if(corrected)assert.deepEqual(original.holes,[junction],id+' original junction');
      assert.deepEqual(holes,corrected?[]:original.holes,id+' road coverage');
      assert.deepEqual(blocks,original.blocks,id+' road obstructions');
      assert.equal(blocks.length,0,id+' blocked path');
    }
    const {points,line,stations}=axis(id);
    let distance=Infinity;
    const byStation={},local=[];
    for(const p of holes){
      const gap=q=>(p.x-q.x)**2+(p.z-q.z)**2;
      let near=0;
      for(let j=1;j<points.length;j++)if(gap(points[j])<gap(points[near]))near=j;
      const q=points[near];
      distance=Math.min(distance,gap(q));
      if(gap(q)<200**2)local.push([3210+2*near+(p.x-q.x)*q.rz-(p.z-q.z)*q.rx,(p.x-q.x)*q.rx+(p.z-q.z)*q.rz,p.y]);
      let k=0;
      for(let i=1;i<line.length;i++)if(gap(line[i])<gap(line[k]))k=i;
      const nearest=stations.reduce((a,b)=>Math.abs(a.stopS-2*k)<Math.abs(b.stopS-2*k)?a:b);
      byStation[nearest.name]=(byStation[nearest.name]??0)+1;
    }
    if(candidate)assert.deepEqual(local,[],id+' 200 m corridor');
    const result={id,before:original.holes.length,holes:holes.length,blocks:blocks.length,byStation,local,
      distanceToChangedAxis:holes.length?Math.floor(Math.sqrt(distance)):null};
    results.set(id,result);
    console.log(JSON.stringify(result));
  }
}finally{
  unlinkSync(bundle);
}
if(summary){
  const read=path=>new Map(readFileSync(path,'utf8').split(/\r?\n/).filter(s=>s.startsWith('{"id":'))
    .map(line=>{const row=JSON.parse(line);return [row.id,row]}));
  const a=read(beforeLog),b=read(afterLog);
  const columns=['checkedPaths','pathProbes','strips','probes','holes','pathBlocks','blocks'];
  const header=['route',...columns.flatMap(k=>[k+'_before',k+'_after']),'remaining_nearest_m','nearest_station'];
  const output=[header.join(',')];
  assert.equal(a.size,8);assert.equal(b.size,8);
  for(const id of ['namba','namba-up',...results.keys()]){
    const before=a.get(id),after=b.get(id),matches=results.get(id);
    assert.equal(after.checkedPaths-before.checkedPaths,6,id);
    assert(after.pathProbes>before.pathProbes&&after.probes>before.probes);
    assert.equal(before.pathBlocks+after.pathBlocks+before.blocks+after.blocks,0,id);
    assert.equal(before.holes,matches?.before??0);
    assert.equal(after.holes,matches?.holes??0);
    const stations=Object.entries(matches?.byStation??{}).map(([name,n])=>name+' '+n).join(' / ');
    output.push([id,...columns.flatMap(k=>[before[k],after[k]]),matches?.distanceToChangedAxis??'',stations].join(','));
  }
  writeFileSync(summary,output.join('\n')+'\n');
}
