import * as THREE from 'three';
import type { GeoBatch } from '../batch';
import { rapitFront, exteriorCab } from './rapit-windows';
import { rapitParts, onFace, type RapitParts } from './rapit-parts';
import { rapitPoint, rapitRows, lensCenter, LAMPS, RAPIT_BLUE } from './rapit-profile';

export { RAPIT_BLUE, RAPIT_NOSE_LENGTH } from './rapit-profile';
const { lerp, smoothstep } = THREE.MathUtils;
const V = THREE.Vector3;
const RUBBER = 0x090f1c;
const SEAM = 0x0d1b49;
const RAIL = 0x294fa5;
const DARK = 0x122866;

function skin(p:RapitParts,side:number) {
  const at=(u:number,y:number)=>rapitPoint(side,u,y);
  const yAt=(v:number)=>rapitRows[Math.round(v*(rapitRows.length-1))];
  const panel=(a:number,b:number,cols:number,color:number)=>
    p.patch(side,cols,rapitRows.length-1,(t,v)=>at(lerp(a,b,t),yAt(v)),color);
  // The silver stripe occupies its own part of the spine. Both colours use
  // the same edge samples so the curved metal never cuts through the stripe.
  const stripeStart=rapitRows.findIndex(y=>y>=1.94);
  const spine=(t:number,j:number)=>{
    const y=rapitRows[j],half=Math.abs(at(0,y).x);
    const split=-1+Math.min(.975,.046/Math.max(.001,half));
    return at(t<=.5?lerp(-1,split,t*2):lerp(split,0,t*2-1),y);
  };
  const last=rapitRows.length-1;
  p.patch(side,2,last,(t,v)=>spine(t,Math.round(v*last)),RAPIT_BLUE,'paint',
    (i,j)=>i===1||j<stripeStart);
  p.patch(side,1,last-stripeStart,(t,v)=>
    spine(t*.5,stripeStart+Math.round(v*(last-stripeStart))),0xdbe2e8);
  rapitFront(p,side);
  // At the inner edge a change of tangent, not a detached strip, creates the lamp shelf.
  panel(1,2,5,RAPIT_BLUE);
  panel(2,3,7,RAPIT_BLUE);
  p.patch(side,8,rapitRows.length-1,(t,v)=>{
    const y=yAt(v),cut=y>=1.05?1:lerp(.19,.70,1-Math.sqrt(Math.max(0,1-((y-.26)/.79)**1.75)));
    return at(3+cut*t,y);
  },RAPIT_BLUE);
  // The rounded fixing line runs along the nose and continues onto the side.
  p.patch(side,64,1,(t,v)=>{
    const u=lerp(-1,4,t),y=1.073+.013*v;
    const q=at(u,y);
    if (u>.93) q.x+=side*.005;
    q.z-=.007;return q;
  },SEAM);
  const screw=(x:THREE.Vector3,axis:THREE.Vector3,d:number)=>{
    p.cylinder(x,axis,d,.014,0x354778);
    p.cylinder(x.clone().addScaledVector(axis,.009),axis,d*.49,.007,0x101935);
  };
  for (const u of [.19,.35,.51,.67,.82,.96,2.47,3.13]) {
    const axis=new V(side*(u>1?1:.79),.05,u>1?-.17:-.62).normalize(),q=at(u,1.04).addScaledVector(axis,.013);
    p.cylinder(q,axis,.064,.037,0x132656);
    screw(q.addScaledVector(axis,.023),axis,.046);
  }
  for (const u of [.63,2.53]) {
    p.stroke(t=>{const q=at(u,.27+.77*t);q.x+=side*.004;q.z-=.003;return q},5,.009,SEAM);
    for (const y of [.35,.59,.84]) {
      const axis=new V(side*.85,.02,u>1?-.1:-.53).normalize();
      screw(at(u,y).addScaledVector(axis,.008),axis,.024);
    }
  }
  for(const y of [.34,.62,.90,1.25,1.62,1.97]) {
    const a=at(.022,y);a.z-=.011;
    screw(a,new V(side*.83,.1,-.56).normalize(),.041);
  }
}

function glazing(p:RapitParts,side:number) {
  // Both arms and the resting blade follow the curvature, rather than chords through the glass.
  const pt=(u:number,y:number,d=.051)=>onFace(side,u,y,d);
  const pivot=pt(.089,2.55,.046);
  p.cylinder(pivot,new V(side*.05,.39,-1),.049,.026,RUBBER);
  p.stroke(t=>pt(lerp(.088,.447,t),lerp(2.551,2.676,t),.056),10,.014,0x141b24);
  p.stroke(t=>pt(lerp(.105,.456,t),lerp(2.551,2.667,t),.055),10,.007,0x42494e);
  p.stroke(t=>pt(lerp(.188,.701,t),2.67+.032*Math.sin(Math.PI*t)-.036*t,.045),14,.017,0x0a0e13,.014);
  p.stroke(t=>pt(lerp(.31,.579,t),2.682-.012*t,.053),6,.009,0x29313c);
  // Short eyebrow, flush at each end.
  p.patch(side,32,3,(u,v)=>{
    const t=.009+.958*u;
    const q=onFace(side,t,3.291+.013*t*t+.026*v,.005+.016*Math.sin(Math.PI*v));
    return q;
  },DARK);
  p.patch(side,30,2,(u,v)=>onFace(side,.007+.842*u,2.491+.023*u*u+.018*v,.012),0x223975);
}

function lightBank(p:RapitParts,side:number,lamps:GeoBatch,tails:GeoBatch,glows:THREE.Vector3[]) {
  // The raised fairing tapers at both ends. The back of each lens trails away
  // on the flank, leaving the quarter-light completely clear when seen from the side.
  p.patch(side,6,42,(s,v)=>{
    const y=1.57+1.866*v, f=smoothstep(y,1.57,2.0)*(1-smoothstep(y,3.23,3.436));
    const q=rapitPoint(side,1+s*f,y); q.z-=.0035+.005*f;
    return q;
  },RAIL);
  for (const [i,y] of LAMPS.entries()) {
    const q=lensCenter(side,y);
    const axis=new V(side*.19,.067,-1).normalize();
    const c=(dist:number)=>q.clone().addScaledVector(axis,dist);
    const len=.476+(2-i)*.022;
    // The narrow recess starts at the outside corner of the bezel, hugging
    // the side all the way to the trailing point. No free-standing spikes.
    for(const [h,col,lift] of [[1,RAPIT_BLUE,.006],[.6,0x13234f,.008],[.31,0x091638,.010]] as const) {
      p.patch(side,10,4,(u,v)=>{
        const t=1-u,m=2*v-1;
        const yy=y-.031*t+.069*h*(1-t)**.66*m;
        const a=rapitPoint(side,2,yy),d=rapitPoint(side,3,yy);
        const z=a.z+.004+len*t;
        const r=Math.min(1,(z-a.z)/(d.z-a.z));
        const x=lerp(a.x,d.x,Math.sin(r*Math.PI*.5));
        return new V(x+side*(lift+.004*(1-m*m)*(1-t)),yy,z);
      },col);
    }
    p.cylinder(c(-.005),axis,.177,.086,0x1a3889);
    p.cylinder(c(.039),axis,.157,.012,0x526487);
    p.cylinder(c(.046),axis,.145,.012,0x101828);
    p.cylinder(c(.052),axis,.148,0,0x8090a1,'paint',undefined,true);
    p.cylinder(c(.054),axis,.124,.008,0x1a2639);
    p.cylinder(c(.059),axis,.099,.007,i===1?0x43202b:0x263345);
    const glint=c(.064);glint.x+=.014*side;glint.y+=.024;
    p.cylinder(glint,axis,.032,.005,0x465667);
    if (i===0) {
      p.cylinder(c(.071),axis,.117,.009,0xffffff,'l',lamps);
      glows.push(p.rel(c(.128)));
    } else if (i===1) p.cylinder(c(.070),axis,.111,.009,0xffffff,'l',tails);
  }
}

export function addRapitNose(b:GeoBatch,lamps:GeoBatch,tails:GeoBatch,glows:THREE.Vector3[],hz:number) {
  const p=rapitParts(b,hz);
  exteriorCab(p);
  for(const side of [-1,1]) {
    skin(p,side);
    glazing(p,side);
    lightBank(p,side,lamps,tails,glows);
  }
}
