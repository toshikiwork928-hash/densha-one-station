import type { GameContext } from '../core/context';
import type { Section } from './viaduct-profile';
import { bridgeApproaches } from './airport-link-roads';
import { getTerrain } from './terrain';

// Measured points on the four pre-existing ways, relative to the mainland
// bridge end. Never key off OSM array order or driving direction.
const ramps=[
  {x:-252,l:-14.5,w:6.5,side:1,split:-249,end:-192},
  {x:-152,l:11,w:10,side:1,split:-184,end:-110},
  {x:-202,l:-37,w:6.5,side:-1,split:-202,end:-128},
  {x:-190,l:-59,w:6.5,side:-1,split:-92,end:-12},
];
const ease=(u:number)=>Math.min(1,Math.max(0,u))**2*(3-2*Math.min(1,Math.max(0,u)));

export function openRamp(d:number,side:number){
  return ramps.some(r=>r.side===side && d>=r.split+22 && d<=r.end+6);
}

export function rinkuRamp(ctx:GameContext,profile:Section[],w:number) {
  const bridge=ctx.route.airportBridge;
  if(!bridge || (w!==6.5 && w!==10))return;
  const sign=bridge.islandAtStart?-1:1;
  const start=sign===1?bridge.from:bridge.to;
  const d=(s:number)=>(s-start)*sign;
  // The airport loop and the lower access road share the same plan
  // vertex. At the inside of the bend the previous 2.627 m total spacing
  // left no room for the 1.80 m diaphragm plus the .92 m lower parapet.
  const lat=(p:Section)=>2+sign*(p.l-2);
  if(w===6.5 && profile.some(p=>Math.abs(d(p.s)-5698.9)<.1 && Math.abs(lat(p)-86.8)<.1 && p.h>9.9)){
    for(const p of profile){
      const dist=Math.hypot(d(p.s)-5698.9,lat(p)-86.8);
      const lift=4.1*ease((148-dist)/116);
      p.y+=lift;p.h+=lift;
    }
    return;
  }
  const r=ramps.find(r=>w===r.w&&profile.some(p=>Math.abs(d(p.s)-r.x)<6 && Math.abs(2+(p.l-2)*sign-r.l)<2));
  if(!r)return;
  const canonical={from:0,to:bridge.to-bridge.from};
  const path=bridgeApproaches(canonical)[r.side>0?1:0],last=path.at(-1)!;
  const {track}=ctx;
  const terrain=getTerrain(ctx),y0=track.trackAt(start).y+9.84,y1=terrain.dryY(start+sign*last.s)+last.rise;
  // Match the actual road level on the mainland approach, including the
  // vertical clearance adjustment over the two railway tracks.
  const height=(q:typeof last)=>{
    const y=y0+(y1-y0)*q.blend;
    const gap=Math.abs(q.lat-2)-2-q.width/2;
    return y+(1-ease((gap-7)/10))*(1-q.blend**6)*Math.max(0,track.trackAt(start+sign*q.s).y+9.84-y);
  };
  const direction=Math.sign(profile.at(-1)!.s-profile[0].s);
  let along=0;
  for(let i=0;i<profile.length;i++){
    const p=profile[i],x=d(p.s);
    if(x>r.end){p.omit=true;continue}
    if(r===ramps[3]){
      // This loop crosses both the airport expressway and the opposite loop.
      // The generic ten-metre wire clearance would collapse both onto one level.
      const l=2+(p.l-2)*sign;
      const raise= Math.min(ease((210-l)/150),ease((-85-x)/172));
      p.y+=7.5*raise;
    }
    if(x<r.split-58)continue;
    const j=Math.min(path.length-2,Math.max(0,Math.floor(x/last.s*(path.length-1))));
    const a=path[j],b=path[j+1],t=Math.min(1,(x-a.s)/(b.s-a.s));
    const deckY=height(a)*(1-t)+height(b)*t;
    p.y+=(deckY+.014-p.y)*ease((x-r.split+58)/75);
    if(x<r.split && r!==ramps[3] && r!==ramps[1])continue;
    const blend=ease((x-r.split)/(r.end-r.split));
    const center=a.lat*(1-t)+b.lat*t,half=(a.width*(1-t)+b.width*t)/2;
    const offset=half+w/2-blend*(w+1);
    const lat=2+sign*(center-2+r.side*offset);
    const next=track.at(p.s,lat,0);
    const f=r===ramps[3]||r===ramps[1]?ease((x-r.split+58)/107):ease((x-r.split)/23);
    p.x+=(next.x-p.x)*f;p.z+=(next.z-p.z)*f;p.l+=(lat-p.l)*f;
    if(x>=r.split+19)p.open=-sign*r.side*direction;
    if(x>=r.end-20)p.open=0;
    along++;
  }
  if(!along)return;
  for(let i=1;i+1<profile.length;i++){
    const a=profile[i-1],p=profile[i],b=profile[i+1];
    if(d(p.s)<r.split-58 || p.omit)continue;
    const v=b.omit?p:b;
    const len=Math.hypot(v.x-a.x,v.z-a.z)||1;
    p.nx=(v.z-a.z)/len;p.nz=(a.x-v.x)/len;
  }
}
