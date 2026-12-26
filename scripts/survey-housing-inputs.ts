// Screening, not an inventory. This cheap pass runs before street, pier and
// lot exclusion. A zero score is a fallback camera, not evidence of a house.
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { loadOsmFor, osmSceneryFor, releaseOsmData } from '../src/world/osm-town';
import { priorBuildingModel } from '../src/world/shinimamiya-midrise';
import { trackSpan } from '../src/route/service';

const args=process.argv.slice(2);
const [from,to,...ids]=args.length ? args : ['泉佐野','堺','izumisano-namba','namba-izumisano'];
assert(from && to && from!==to && ids.length, 'START END ROUTE [ROUTE...]');
for (const id of ids) {
  const route=ROUTES[id];
  assert(route,id);
  const names=route.stations.map(v=>v.name);
  const indices=[from,to].map(q=>names.indexOf(q));
  assert(!indices.includes(-1),id);
  await loadOsmFor(route);
  const data=osmSceneryFor(route);
  assert(data,id);
  const rows=[];
  for (const row of data.buildings) {
    const [s,x,w,d,,floors,type]=row, [l,r]=trackSpan(route,s,30);
    const gap=Math.max(l-x,x-r);
    if(gap>43 || gap<5 || priorBuildingModel(true,String.fromCharCode(type),w,d,floors)!=='house') continue;
    rows.push({s,x,gap});
  }
  for(let i=Math.min(...indices);i<Math.max(...indices);i++){
    const a=route.stations[i], b=route.stations[i+1];
    const section=rows.filter(r=>r.s>a.platform.to+35 && r.s<b.platform.from-30);
    // Favor a close group on one side and near the focal plane of our
    // inspection camera. Do not use this score to populate empty areas.
    const density=section.map(r=>{
      let pts=0;
      for (const q of section) {
        if(q.x*r.x>0 && Math.abs(q.s-r.s)<36 && q.gap>6 && q.gap<33) pts+=1/(Math.abs(q.gap-16)+9);
      }
      return [pts,r.s,r.x];
    }).sort((a,b)=>b[0]-a[0]);
    const [score,s,x]=density[0] || [0,(a.stopS+b.stopS)/2,18];
    console.log(JSON.stringify({id,i,a:a.name,b:b.name,s,x,lots:section.length,score}));
  }
  releaseOsmData();
}
