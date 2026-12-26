/** Compile as in docs/hamadera-survey.md. No network or renderer required. */
import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
import { hamaderaTracks } from '../src/route/hamadera-layout';
import { buildTrack } from '../src/route/track';
import { fieldAnchor } from '../src/world/field/placement';

const listed=new Set(LINES.flatMap(line=>line.dirs.map(d=>d.id)));
const edges=new Map<string,string[]>();
let surveyed=0;
for(const route of Object.values(ROUTES)){
  const names=route.stations.map(s=>s.name);
  for(let i=1;i<names.length;i++){
    const edge=[names[i-1],names[i]].sort().join(' / ');
    if(!edges.has(edge))edges.set(edge,[]);
    edges.get(edge)!.push(route.id);
  }
  const from=names.indexOf('浜寺公園'),to=names.indexOf('諏訪ノ森');
  const f=fieldAnchor(route);
  assert.equal(!!f,from>=0 && to>=0 && Math.abs(to-from)===1,route.id);
  if(!f)continue;
  assert.equal(f.sign,Math.sign(to-from),route.id);
  const track=buildTrack(route),origin=track.trackAt(f.s);
  const park=hamaderaTracks(route,route.stations[from]);
  assert.equal(park.length,2);
  for (const [id,s] of [['park-south',5990],['hamadera-road',6275],['suwa-south',6455],['suwanomori',6710]] as const) {
    const gate=route.crossings?.find(c=>c.id.endsWith(id));
    assert(gate && Math.abs((gate.s-f.s)*f.sign-(s-6118))<.01,route.id+' '+id);
  }
  let max=0;
  for(let u=-380;u<=722;u++){
    const at=f.s+f.sign*u;
    const p=track.trackAt(at);
    const s=6118+u;
    // Match the clearance envelope used by tools/hamadera/verify.py, including
    // both sidings of the station and the full turnouts.
    for (const branch of park) {
      const x=(branch.lat(at)-2)*f.sign;
      const fwd=(s-(x<0?5890:5830))/90;
      const outer=2+(x<0?4:9.2)*.5*(1+Math.cos(Math.PI*Math.max(0,Math.min(1,fwd))));
      assert(Math.abs(x)<=outer+.01,route.id+' siding at '+s+' offset '+x);
    }
    max=Math.max(max,Math.hypot(p.x-origin.x-f.sign*u*origin.rz,p.y-origin.y,p.z-origin.z+f.sign*u*origin.rx));
  }
  assert(max<.01,route.id+' 3D deviation '+max+' m');
  console.log(route.id, f.s, f.sign, 'max drift (m)',max);
  surveyed++;
}
console.log({routes:Object.keys(ROUTES).length,listed:listed.size,edges:edges.size,surveyed});
assert.equal(surveyed,12);
