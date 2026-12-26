import { ROUTES } from '../../src/route';
import {loadOsmFor,osmSceneryFor,releaseOsmData} from '../../src/world/osm-town';
import {priorBuildingModel} from '../../src/world/shinimamiya-midrise';
for(const id of ['shiokaze','izumisano-misaki','misaki-wakayamako','airport']){
 const r=ROUTES[id]; await loadOsmFor(r);
 const o=osmSceneryFor(r);
 console.log(id, r.stations.map(t=>[t.name,t.stopS]), r.coastalLandmarks?.map(t=>[t.kind,t.s]));
 for(let i=1;i<r.stations.length;i++){
 const a=r.stations[i-1],b=r.stations[i];
 const houses=(o?.buildings??[]).filter(([s,x,w,d,,f,t])=>s>a.stopS&&s<b.stopS&&Math.abs(x)<43&&priorBuildingModel(true,String.fromCharCode(t),w,d,f)==='house');
 const h=houses.sort((a,b)=>Math.abs(a[1])-Math.abs(b[1]));
 console.log(a.name,h.length,h.slice(0,3).map(x=>x.slice(0,2)));
 }
 releaseOsmData()
}
