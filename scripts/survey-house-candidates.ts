// Planning estimate only. Does not exclude station, reserve or parcel conflicts.
// Shared and reversed services contain the same physical houses. Never add route counts.
import { ROUTES,lineOf } from '../src/route';
import { trackSpan } from '../src/route/service';
import { loadOsmFor,osmSceneryFor,releaseOsmData } from '../src/world/osm-town';
import { priorBuildingModel } from '../src/world/shinimamiya-midrise';
const hits=[];
for(const route of Object.values(ROUTES)){
 await loadOsmFor(route);
 const osm= osmSceneryFor(route);
 const st=route.stations.map(st=>st.stopS);
 const lots=new Array(st.length-1).fill(0), mask=new Map();
 for(const [s,x,w,d,,floors,type] of osm?.buildings??[]){
   const i=st.findIndex(q=>q>s)-1;
   if(i<0||Math.abs(x)>80)continue;
   const k=Math.round(s/10)*10;
   if(!mask.has(k))mask.set(k,trackSpan(route,k,30));
   const [l,r]=mask.get(k),gap=Math.max(l-x,x-r);
   if(gap>43||gap<4.5)continue;
   if(priorBuildingModel(true,String.fromCharCode(type),w,d,floors)==='house')lots[i]++;
 }
 hits.push({route:route.id,line:lineOf(route.id)?.id,estimates:lots,rows:lots.reduce((a,b)=>a+b,0)});
 releaseOsmData();
}
console.log(JSON.stringify(hits));
