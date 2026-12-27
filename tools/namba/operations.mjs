// Compare the released checkout with this branch after real service
// selection. No data from either build are written to the other.
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

async function game(root,label){
  const outfile=resolve('node_modules/.cache/namba-route-'+process.pid+'-'+label+'.mjs');
  const contents=`export {ROUTES} from './src/route';
    export {applyService,selectableServices} from './src/route/service';
    export {realDayOf} from './src/route/real-diagram';`;
  await build({stdin:{contents,resolveDir:resolve(root),loader:'ts'},outfile,
    bundle:true,platform:'node',format:'esm',external:['three'],loader:{'.css':'empty'}});
  return import(pathToFileURL(outfile).href);
}
if(!process.argv[2])throw Error('Pass a local checkout of the released revision');
const before=await game(process.argv[2],'base');
const after=await game('.','candidate');
const all=Object.keys(before.ROUTES);
assert.deepEqual(all,Object.keys(after.ROUTES));
const totals={routes:all.length,sections:0,services:0,stations:0,observedTrains:0,changesToScenery:[]};
function verify(a,b,label){
  try{assert.deepStrictEqual(a,b)}
  catch(err){console.error('Route check failed',label);throw err}
}
for(const id of all){
  const a=before.ROUTES[id],b=after.ROUTES[id];
  const north=['なんば','新今宮'].every(name=>a.stations.some(st=>st.name===name));
  if(north)totals.sections++;
  if(JSON.stringify(a.reserved)!==JSON.stringify(b.reserved)){
    if(!north)throw Error('Changed reserved sites along another route '+id);
    totals.changesToScenery.push(id);
  }
  function compareRoutes(r,s,key){
    const ax={...r},bx={...s};
    // These are the exclusion polygons for buildings, piers and roads.
    if(north){delete ax.reserved;delete bx.reserved}
    verify(ax,bx,key);
  }
  compareRoutes(a,b,id);
  for(const time of ['morning','noon','evening','night']){
    const key=id+' '+time,day=before.realDayOf(a,time);
    verify(day,after.realDayOf(b,time),key+' diagram');
    totals.observedTrains+=day?.trains.length??0;
    verify(before.selectableServices(a,time),after.selectableServices(b,time),key+' TOP options');
    for(const {id:service} of a.services??[]){
      const left=structuredClone(a),right=structuredClone(b);
      left.timeOfDay=right.timeOfDay=time;
      const applied=before.applyService(left,service);
      verify(applied,after.applyService(right,service),key+' '+service);
      compareRoutes(left,right,key+' '+service);
      totals.services++;
      totals.stations+=left.stations.length;
    }
  }
}
assert(totals.sections>=4&&totals.services>0&&totals.observedTrains>0);
console.log('Route and service comparison OK',JSON.stringify(totals));
