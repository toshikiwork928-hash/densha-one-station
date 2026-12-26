// The Hamadera relief track is a GeoBatch rather than running-rails + InstancedMesh.
// Check the actual drawn solids against the normal service's path at the mismatches.
import { Scene, Raycaster,Vector3 } from 'three';
import {ROUTES} from '../../src/route';
import {buildTrack} from '../../src/route/track';
import {applyService} from '../../src/route/service';
import {buildCoastalSpecialStations,coastalThirdTracks} from '../../src/world/coastal-stations';
import {EventBus} from '../../src/core/events';
import assert from 'node:assert/strict';
const route=structuredClone(ROUTES['izumisano-namba']);
route.timeOfDay='night';applyService(route,'local');
const track=buildTrack(route),scene=new Scene(),events=new EventBus();
const sta=route.stations.find(s=>s.name==='浜寺公園')!;
const zone=coastalThirdTracks(route,sta).find(t=>Math.abs(track.pathLat(sta.stopS)-t.lat(sta.stopS))<.01)!;
assert(zone);
buildCoastalSpecialStations({route,track,scene,events} as any,sta);
scene.updateMatrixWorld(true);
const g=scene.getObjectByName('coastal-third-track')!;
const ray=new Raycaster();ray.far=1;
function test(s:number,l:number){
 ray.set(track.at(s,l,1),new Vector3(0,-1,0));
 return 1-(ray.intersectObject(g,true)[0]?.distance??1);
}
let rails=0,ties=0,badRail=0,badTie=0,offset=0;
for(let s=zone.from+.125;s<zone.to;s+=.25){
 const l=track.pathLat(s);
 offset=Math.max(offset,Math.abs(l-zone.lat(s)));
 for(const d of [-.5335,.5335]){
  rails++;
  if(Math.abs(test(s,l+d)-.383)>.025)badRail++;
 }
}
for(let s=zone.from;s<zone.to;s+=1){
 ties++;
 if(Math.abs(test(s,zone.lat(s))-.25)>.025)badTie++;
}
console.log(JSON.stringify({from:zone.from,to:zone.to,offset,rails,ties,badRail,badTie}));
assert(!badRail&&!badTie&&offset<.02);
