import type { TrackLine } from '../../route/service';
import type { Track } from '../../route/track';
import type { GeoBatch } from '../batch';

// All measurements are in the original Namba frame. Follow both running
// lines even as they bend through a crossing. Do not move either rail.
type Spot={s:number,l:number};
type Blade={kind:'check'|'wing'|'inner', points:Spot[]};
const half=.535;
export function crossingBlades(lines:TrackLine[],start:number,end:number) {
  const parts:Blade[]=[];
  for(const [j,a] of lines.entries())for(const b of lines.slice(0,j)){
    const lo=Math.max(a.from,b.from,start),hi=Math.min(a.to,b.to,end);
    if(lo>=hi)continue;
    const gap=(s:number)=>a.lat(s)-b.lat(s);
    for(let i=lo+1;i<=hi;i++){
      const x=gap(i-1),y=gap(i);
      const frog=(Math.abs(x)<2*half)!==(Math.abs(y)<2*half);
      // Touching at the beginning or end of a switch is not a diamond.
      const inner=(x<0)!==(y<0)&&Math.abs(y-x)>.012;
      if(!frog&&!inner)continue;
      const centre=i-(y-(inner?0:Math.sign(x+y)*2*half))/(y-x);
      const pitch=Math.min(3.34,.416/Math.abs(y-x));
      for(const side of [-1,1]){
        function bend(kind:Blade['kind'],length:number,lat:(d:number,flare:number)=>number){
          const points:Spot[]=[];
          for(const u of [-1,-.74,-.37,0,.37,.74,1]){
            const s=centre+u*length;
            const l=(a.lat(s)+b.lat(s))/2;
            const flare=Math.abs(u)===1?.076:0;
            points.push({s,l:l+side*lat(Math.abs(gap(s))/2,flare)});
          }
          parts.push({kind,points});
        }
        if(inner){
          // The two folded lips inside the obtuse crossings. Follow the
          // nearer running face, leaving a channel on either side.
          bend('inner',pitch,(d,f)=>half-d-.157-f);
        }else{
          bend('check',2.31,(d,f)=>d+half-.157-f);
          bend('wing',Math.min(2.79,pitch),(d,f)=>Math.abs(half-d)+.157+f);
        }
      }
    }
  }
  return parts;
}

export function addBlades(batch:GeoBatch,track:Track,blades:Blade[]){
  // Sweep the bevels together. Overlapping boxes would leave slivers
  // through the bend and would let two coplanar caps fight for depth.
  const section=[[-.034,.331],[-.034,.369],[-.024,.379],[.024,.379],[.034,.369],[.034,.331]];
  for(const {points,kind} of blades){
    const rows=points.map(({s,l})=>section.map(([x,y])=>track.at(s,l+x,y).toArray()));
    const top=kind==='wing'?0xc1bab0:0xa79e95;
    const sides=[0x604c40,0x928278,top,0x948479,0x5e4e47];
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      for(const [j,c] of sides.entries()){
        batch.addTris('body',[...a[j],...a[j+1],...b[j+1], ...a[j],...b[j+1],...b[j]],c);
      }
    }
    for(const row of [[...rows[0]].reverse(),rows[rows.length-1]]){
      for(let i=2;i<row.length;i++)batch.addTris('body',[...row[0],...row[i-1],...row[i]],0x69534b);
    }
  }
}
