import type { GameContext } from '../../core/context';
import { M } from '../batch';
import type { Street } from '../street-network';
import { northPart } from './field';
import { terminalSection } from './namba';

// Surveyed carriageways with clipped sections below the railway. Physical
// abutments in the Namba frame. Nagai-koen-dori has its own existing span.
const openings=[[5277,5308],[6535,6565],[7635,7665]];

// Recover only the part of the original sampled line between two surviving
// road ends. Keep the split lanes in the original traffic and light streams.
export function southPassages(ctx:GameContext) {
  const frame=terminalSection(ctx.route);
  if(!frame)return;
  const {mapS,mapL}=frame;
  const spans=openings.map(([a,b])=>[mapS(a),mapS(b)]);
  const joins=new Set<Street>();
  function collect(samples:number[],pieces:number[][],w:number,cls:number,
                   clear:(s:number,l:number)=>boolean){
    for(let i=1;i<pieces.length;i++){
      const a=pieces[i-1],b=pieces[i];
      const s=a[a.length-2],l=a[a.length-1];
      const v=mapL(l),q=mapL(b[1]);
      if(Math.min(v,q)>-6||Math.max(v,q)<20||Math.max(v,q)>37||Math.min(v,q)<-15)continue;
      const ok=spans.some(([lo,hi])=>(s-lo)*(s-hi)<0&&(b[0]-lo)*(b[0]-hi)<0);
      if(!ok)continue;
      const start=samples.findIndex((u,j)=>!(j%2)&&u===s&&samples[j+1]===l);
      const end=samples.findIndex((u,j)=>j>start&&!(j%2)&&u===b[0]&&samples[j+1]===b[1]);
      if(start<0||end<=start)continue;
      const pc=samples.slice(start,end+2);
      if(!pc.every((u,j)=>j%2||clear(u,pc[j+1])))continue;
      joins.add({pc,cls,w,first:w,last:w});
    }
  }
  return {collect,joins};
}

// Use the existing deck edge function for both sides of each opening. The
// through tracks, slab, rail height and surface streets remain in place.
export function southSpans(ctx:GameContext,from:number,to:number,
  edges:(s:number)=>[number,number],column:(s:number)=>void,depth=1.1) {
  const frame=terminalSection(ctx.route);
  if(!frame)return;
  const gaps:number[][]=[];
  for(const [a,b] of openings){
    const [start,end]=[frame.mapS(a),frame.mapS(b)].sort((x,y)=>x-y);
    if(start<from||end>to)continue;
    gaps.push([start-6,end+6]);
    column(start);
    column(end);
    const n=Math.ceil((end-start)/4),step=(end-start)/n;
    // At Matsumushi-dori the Koya branch is already on a separate slab.
    // Follow the bearings of that slab, including its different soffit.
    const centre=(s:number)=>{
      const [l,r]=edges(s);
      return ctx.track.at(s,(l+r)/2,-depth);
    };
    let last=centre(start);
    for(let k=0;k<n;k++){
      const s=start+(k+.5)*step;
      const [l,r]=edges(s);
      const next=centre(start+(k+1)*step);
      const dx=last.x-next.x,dz=last.z-next.z,span=Math.hypot(dx,dz);
      const v=last.lerp(next,.5);
      northPart(ctx.scene,'Girder',M(v.x,v.y,v.z,Math.atan2(dx,dz),(r-l-.46)*step/(26*span),1,span/4));
      last=next;
    }
  }
  return (s:number)=>gaps.some(([a,b])=>s>=a&&s<=b);
}
