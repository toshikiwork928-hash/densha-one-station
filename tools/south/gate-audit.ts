// npx is unnecessary. Bundle with the repository esbuild, then pass the QA root.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync,gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import {ROUTES} from '../../src/route';
import {buildTrack} from '../../src/route/track';
const root=process.argv[2];
const read=(file:string)=>readFileSync(root+'/'+file,'utf8').split('\n').filter(l=>l.startsWith('{"id"')).map(l=>JSON.parse(l));
const previous=JSON.parse(gunzipSync(readFileSync('docs/south/inspection/roads.json.gz')).toString());
const results=[];
for(const row of read('gateroad')){
 const id=row.id,route=ROUTES[id],track=buildTrack(route);
 const air=id.startsWith('airport');
 const names=air?['泉佐野','りんくうタウン','関西空港']:['紀ノ川','和歌山市'];
 const centres=names.map(name=>{const s=route.stations.find(t=>t.name===name)!;return (s.platform.from+s.platform.to)/2});
 const up=centres[0]>centres[1];
 const range=(s:number)=>names.slice(1).findIndex((_,i)=>(s-centres[i])*(s-centres[i+1])<=0);
 const old=previous.roads[id];
 // Rinku's 7 m pedestrian return was shortened. It contributes 93 fewer
 // surface samples and does not enter the >=8 m reservation probe list.
 assert.equal(row.probes,old.probes-(air?93:0));
 for(const key of ['pathProbes','firstHoles','firstBlocks'])assert.deepEqual(row[key],old[key],key);
 assert.equal(row.blocks,0);assert.equal(row.pathBlocks,0);
 const sections=read('gatephysical').find(q=>q.id===id);
 assert(!sections.bad.length&&!sections.streetBad.length);
 const points=read('gateerr').filter(r=>r.id===id);
 assert.equal(points.length,row.holes);
 // Nearest station chainage is a geographic attribution, not the axis of
 // the street that generated the reservation. Record the offset too.
 for(const d of points){
   let distance=Infinity,at=0;
   for(let s=0;s<track.length;s+=1){
    const p=track.trackAt(s),r=Math.hypot(d.p.x-p.x,d.p.z-p.z);
    if(r<distance){distance=r;at=s}
   }
   Object.assign(d,{at,offset:Math.round(distance),section:range(at)});
 }
 const decks=read('gatedecks').find(q=>q.id===id);
 assert(!decks.contacts.length);
 if(air)assert(!decks.cross.some((q:any)=>q.gap<4));
 if(decks.spans)delete decks.spans;
 for(const c of decks.columns){
  assert(c.bottom<=c.ground+.05);
  if(c.gap!==undefined)assert(Math.abs(c.gap)<.001);
  // Link and approach generation runs in the down reference frame.
  c.section=range(up&&c.type!=='osm'?track.length-c.s:c.s);
 }
 for(let i=0;i+1<names.length;i++){
   const holes=points.filter(p=>p.section===i),cols=decks.columns.filter((c:any)=>c.section===i);
   console.log(id,names[i],centres,'holes',holes.length,'off',holes.filter(p=>p.dy===null).length,'offset',Math.max(0,...holes.map(h=>h.offset)),'supports',cols.length,'cross',decks.cross.filter((p:any)=>range(p.s)===i&&p.gap<3.9));
 }
 results.push({id,centres,names,row,sections,points,decks});
}
assert.equal(results.length,4);
writeFileSync('docs/south/gate/roads.json.gz',gzipSync(JSON.stringify(results)));
