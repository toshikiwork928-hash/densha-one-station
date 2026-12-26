import assert from 'node:assert/strict';
import { Color } from 'three';
import { ROUTES } from '../../src/route';
import { buildTrack } from '../../src/route/track';
import { southGround } from '../../src/world/south-ground';
import { southVerge } from '../../src/world/south-verge';
import { southHomes } from '../../src/world/south-houses';
import { litConcourse, releaseRanges } from '../../src/world/field/south-scope';

const approved=['泉佐野 りんくうタウン','りんくうタウン 関西空港','紀ノ川 和歌山市',
  'みさき公園 孝子','孝子 和歌山大学前','和歌山大学前 紀ノ川','和歌山市 和歌山港'];
const land='泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園'.split(' ');
for(const [i,b] of land.slice(1).entries())if(land[i]!=='紀ノ川')approved.push(land[i]+' '+b);
const included=new Set<string>();
const real=new Set<string>(), mountain=new Set<string>();
let fictional=0;
let checked=0, outside=0, rendered=0;
for(const route of Object.values(ROUTES)){
  const ranges=releaseRanges(route),bounds=ranges[0],stations=route.stations;
  const homes=southHomes(route),ground=southGround(route),edge=southVerge(route,false);
  const track=bounds?buildTrack(structuredClone(route)):undefined;

  let matched=false;
  for(const [i,b] of stations.slice(1).entries()){
    const a=stations[i];
    const pair=[a.name,b.name].join(' ');
    const index=approved.findIndex(x=>x===pair||x===b.name+' '+a.name);

    const mid=(a.platform.to+b.platform.from)/2;
    checked++;
    if(route.id==='sakuragaoka'){
      // Shared planting and lighting only. No real south service area.
      assert.equal(pair,'桜ヶ丘 みなと川');
      assert.equal(ranges.length,0);
      assert.equal(homes(mid),undefined);
      assert(litConcourse(route,a.name)&&litConcourse(route,b.name));
      let strips=0;
      edge?.({add(){strips++},addTris(){}} as any,mid,1,0,0,0,0,0,5);
      assert.equal(strips,3);
      fictional++;
      continue;
    }
    (route.id.startsWith('mountain')?mountain:real).add([a.name,b.name].sort().join(' '));
    if(!bounds)assert(!litConcourse(route,a.name)&&!litConcourse(route,b.name));
    if(index>=0){
      assert(ranges.some(r=>mid>=r.from&&mid<=r.to),pair);
      assert(homes(mid),pair);
      included.add(approved[index]);matched=true;
      continue;
    }
    assert(ranges.every(r=>mid<r.from||mid>r.to),pair);
    if(!bounds&&!edge&&!ground)continue;
    for(let s=a.platform.to+1;s<b.platform.from;s+=10){
      outside++;
      assert.equal(homes(s),undefined);
      const color=new Color(0);
      ground?.(color,s,30,2);
      assert.equal(color.getHex(),0,pair);
      edge?.({add(){assert.fail(pair)}} as any,s,1,0,0,0,0,0,5);
      if(track)for(const bounds of ranges){
        const p=track.trackAt(bounds.from),q=track.trackAt(bounds.to);
        const t=track.trackAt(s);
        if(bounds&&Math.hypot(t.x-p.x,t.z-p.z)<bounds.to-bounds.from+350&&(t.x-p.x)*p.rz-(t.z-p.z)*p.rx>0&&(t.x-q.x)*q.rz-(t.z-q.z)*q.rx<0)rendered++;
      }
    }
  }
  assert.equal(!!bounds,matched,route.id);
}
console.log({routes:Object.keys(ROUTES).length,checked,outside,rendered,included});
assert.equal(included.size,approved.length);
assert.equal(rendered,0);

assert.equal(real.size,43);
assert.equal(mountain.size,4);
assert.equal(fictional,1);
console.log({mainAndAirport:real.size,fictional,mountain:mountain.size});
