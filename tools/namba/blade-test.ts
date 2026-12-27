// Sample the actual polyline segments in the Namba frame, including
// both obtuse crossings in a diamond. Test 1 cm intervals along track.
import assert from 'node:assert/strict';
import { trackLines } from '../../src/route/service';
import { namba } from '../../src/route/routes/namba';
import { crossingBlades } from '../../src/world/north/crossing';

export function bladeTest(){
  const lines=trackLines(namba);
  const strips=crossingBlades(lines,9300,9788);
  const counts={check:0,wing:0,inner:0};
  for(const o of strips)counts[o.kind]++;
  assert.deepEqual(counts,{check:24,wing:24,inner:4});
  let rail=Infinity,neighbour=Infinity,clips=Infinity,sections=0;
  for(let i=930000;i<=978800;i++){
    const s=i/100;
    const active=strips.filter(o=>o.points[0].s<=s&&o.points.at(-1)!.s>=s);
    if(!active.length)continue;
    sections++;
    const offsets=active.map(({points})=>{
      const j=Math.max(1,points.findIndex(p=>p.s>=s));
      const p=points[j-1],q=points[j];
      return p.l+(q.l-p.l)*(s-p.s)/(q.s-p.s);
    });
    const heads=lines.filter(l=>l.from<=s&&s<=l.to).flatMap(l=>[l.lat(s)-.535,l.lat(s)+.535]).sort((a,b)=>a-b);
    const chairs:number[]=[];
    for(let j=0;j<heads.length;){
      const lo=j++;
      while(j<heads.length&&heads[j]-heads[lo]<.29)j++;
      chairs.push((heads[lo]+heads[j-1])/2);
    }
    for(const [j,v] of offsets.entries()){
      for(const x of heads)rail=Math.min(rail,Math.abs(v-x)-.035-.034);
      for(const x of chairs)clips=Math.min(clips,Math.abs(v-x)-.118-.034);
      for(let k=0;k<j;k++)neighbour=Math.min(neighbour,Math.abs(v-offsets[k])-.068);
    }
  }
  assert(sections>7000&&rail>.08&&neighbour>.1&&clips>.003);
  return {counts,sections,rail,neighbour,clips};
}
