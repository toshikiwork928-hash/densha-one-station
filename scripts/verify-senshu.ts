import { houseTrim } from '../src/world/house-relief';
import assert from 'node:assert/strict';
import { ROUTES } from '../src/route';
import { GeoBatch } from '../src/world/batch';
import { hipSections, houseFinish, ridgeDetail, senshuRange } from '../src/world/field/senshu';

const hits=new Map<string,number>();
for (const route of Object.values(ROUTES)) {
  const inside=senshuRange(route);
  for (let i=1;i<route.stations.length;i++) {
    const a=route.stations[i-1], b=route.stations[i];
    const covered=inside((a.stopS+b.stopS)/2);
    if (covered) {
      const pair=[a.name,b.name].sort().join('/');
      hits.set(pair,(hits.get(pair)??0)+1);
    }
    if ([a.name,b.name].some(n=>['なんば','七道','羽倉崎','りんくうタウン'].includes(n))) assert(!covered);
  }
}
assert.equal(hits.size,19);
assert.deepEqual([...hits.values()].sort((x,y)=>x-y),[...Array(6).fill(10),...Array(13).fill(12)]);
for (const {part} of hipSections) {
  assert.equal(part.count,18);
  assert(part.uv.every(q=>q>=0&&q<=1));
  for(let i=0;i<part.count;i++)assert(part.nrm[i*3+1]>0);
}
let max=0;
for(const [w,d] of [[4,5],[7.5,10],[12,7],[9,9]])for(const full of [false,true])for(const axis of [false,true])for(const hip of [false,true]){
  const b=new GeoBatch(),top=5.85,rise=2.2;
  ridgeDetail(b,w,d,top,rise,axis,hip,0x424242,full);
  houseFinish(b,w,d,top,rise,axis,!hip,full);
  const g=b.geometry('body')!;
  g.computeBoundingBox();
  const box=g.boundingBox!;
  assert(box.min.x>=-w/2-.451 && box.max.x<=w/2+.451);
  assert(box.min.z>=-d/2-.451 && box.max.z<=d/2+.451);
  assert(box.max.y<top+rise+.14 && box.min.y>=0);
  max=Math.max(max,g.attributes.position.count/3);
}
console.log({pairs:hits.size,appearances:[...hits.values()].reduce((p,q)=>p+q,0),max});

// In Tadaoka width is min(lot width - 2.6, 12) for a detached house,
// with a minimum lot of 8.4 m. Inspect the emitted service box, not just
// the nominal center. Its height overlaps both existing rear windows.
for (const w of [5.8, 9, 12]) {
  const b=new GeoBatch(), d=8;
  houseTrim(b,w,d,0xffffff,true,true);
  const p=b.geometry('body')!.attributes.position;
  let vertices=0;
  for (let i=0;i<p.count;i++) {
    if(p.getY(i)>2 || p.getZ(i)<d*.5+.14)continue;
    assert(p.getX(i)>-.27*w+.725 && p.getX(i)<.23*w-.725);
    vertices++;
  }
  assert(vertices>0);
}
