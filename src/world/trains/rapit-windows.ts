// A real opening in the blue shell, with a separate dark interior, edge seals and panes.
// The player's driving desk and the simulation are independent of this exterior-only cabin.
import { MathUtils, Vector3 } from 'three';
import { WIND, QUARTER, rapitPoint, rapitRows, RAPIT_BLUE } from './rapit-profile';
import { type RapitParts } from './rapit-parts';

const { lerp, smoothstep }=MathUtils;
const V=Vector3;
const glassRows=(lo:number,hi:number)=>[lo,lo+.016,lo+.044,lo+.085,hi-.085,hi-.044,hi-.016,hi];
const ys=Array.from(new Set([...rapitRows,...glassRows(WIND.low,WIND.high),...glassRows(QUARTER.low,QUARTER.high)])).sort((a,b)=>a-b).filter((y,i,a)=>!i||y-a[i-1]>.000001);
const spans=[1,21,3,7,3];
const cuts=[0,...spans.map((_,i)=>spans.slice(0,i+1).reduce((a,b)=>a+b,0))];
const n=cuts[5];
const holes=[WIND,QUARTER];
const col=(i:number,y:number)=>{
  const ends=[0];
  for(const w of holes) {
    const d=Math.min(y-w.low,w.high-y),tiny=w===QUARTER;
    const f=1-Math.min(1,Math.max(0,d/.086));
    const r=(tiny?.019:.048)*(1-Math.sqrt(1-f*f));
    const v=MathUtils.clamp((y-w.low)/(w.high-w.low),0,1);
    ends.push(w.near+r+(tiny?.024*(1-v)**2:0),w.far-r-(tiny?.010*(1-v)**2:.011*v*v));
  }
  const j=cuts.findIndex(k=>k>i);
  if(j<0)return 1;
  return lerp(ends[j-1],ends[j]??1,(i-cuts[j-1])/spans[j-1]);
};
function panelPoint(side:number,i:number,y:number) {
  const u=col(i,y);
  const arc=(.016-(y-2.52)*.006)*u*u*smoothstep(y,2.24,2.51)*(1-smoothstep(y,3.37,3.60))*(1-smoothstep(u,.96,1));
  return rapitPoint(side,u,y+arc);
}
export function rapitFront(p:RapitParts,side:number) {
  p.patch(side,n,ys.length-1,(u,v)=>panelPoint(side,Math.round(u*n),ys[Math.round(v*(ys.length-1))]),RAPIT_BLUE,'paint',(i,j)=>
    !holes.some((w,k)=>i>=cuts[1+2*k]&&i<cuts[2+2*k]&&ys[j]>=w.low&&ys[j+1]<=w.high));
  for(const [k,w] of holes.entries()) {
    const a=cuts[1+2*k],b=cuts[2+2*k],rows=ys.filter(y=>y>=w.low&&y<=w.high);
    const at=(i:number,j:number)=>panelPoint(side,a+i,rows[j]);
    const cols=b-a,last=rows.length-1;
    p.patch(side,cols,last,(u,v)=>at(Math.round(u*cols),Math.round(v*last)),k?0x152940:0x283d51,'glass');
    // Thin rubber lips run exactly along the open edge; the moulded exterior continues
    // between the main pane and the narrow return light.
    const seals=(line:(t:number)=>Vector3,count:number)=>{
      for(let i=0;i<count;i++) {
        const q=line(i),r=line(i+1);
        p.wire(q,r,k?.021:.019,0x091839);
        const offset=new V(.008*side,-.006,-.011);
        p.wire(q.add(offset),r.add(offset),.004,0x142752);
      }
    };
    for(const j of [0,last])seals(i=>at(i,j),cols);
    for(const i of [0,cols])seals(j=>at(i,j),last);
  }
}

export function exteriorCab(p:RapitParts) {
  const {block,wire}=p;
  // Back wall and partition visible through the windscreen.
  block(new V(0,2.805,2.72),2.12,1.32,.096,0x192532);
  block(new V(0,2.956,2.625),.586,1.134,.055,0x303e4a);
  block(new V(0,3.018,2.587),.471,.620,.018,0x101b28);
  block(new V(0,3.402,2.420),1.72,.055,.660,0x1a2331);
  block(new V(0,2.386,2.122),1.68,.177,1.08,0x182331);
  for(const s of [-1,1]) {
    block(new V(s*.774,2.91,2.644),.588,.996,.15,0x222f3e);
    block(new V(s*1.083,2.923,2.655),.057,.882,.180,0x1d2939);
    block(new V(s*.367,2.90,2.51),.047,.924,.075,0x566572);
    wire(new V(s*.409,2.486,2.37),new V(s*.409,3.326,2.37),.024,0x879298);
    block(new V(s*.610,2.492,2.052),.735,.245,.350,0x1c2935,0,-.115);
    block(new V(s*.622,2.614,2.054),.744,.044,.359,0x44505b);
    block(new V(s*.580,3.281,2.172),.700,.117,.047,0x1d2a37);
  }
  block(new V(-.661,2.632,2.155),.474,.575,.147,0x182532,0,.10);
  block(new V(-.661,2.974,2.183),.327,.191,.118,0x263645);
  block(new V(-.666,3.037,2.15),.340,.069,.131,0x576574);
  block(new V(.682,2.788,2.34),.477,.35,.09,0x344853);
  block(new V(.682,2.806,2.286),.401,.229,.016,0x172637);
}
