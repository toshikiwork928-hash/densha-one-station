/** Compile as in docs/hamadera-survey.md. No network or renderer required. */
import assert from 'node:assert/strict';
import { LINES, ROUTES } from '../src/route';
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
  let max=0;
  for(let u=-108;u<=320;u++){
    const p=track.trackAt(f.s+f.sign*u);
    max=Math.max(max,Math.hypot(p.x-origin.x-f.sign*u*origin.rz,p.y-origin.y,p.z-origin.z+f.sign*u*origin.rx));
  }
  assert(max<.01,route.id+' 3D deviation '+max+' m');
  console.log(route.id, f.s, f.sign, 'max drift (m)',max);
  surveyed++;
}
console.log({routes:Object.keys(ROUTES).length,listed:listed.size,edges:edges.size,surveyed});
assert.equal(surveyed,10);
