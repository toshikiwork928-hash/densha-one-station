// The loop and its two access ramps share an edge at each fork. Catenary
// clearance must raise all three ways together, including on reverse runs.
import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { deckSections, type Section } from '../viaduct-profile';
import type { Grade, Highway } from '../viaduct-graph';
import { terminalSection } from './namba';
import { IMAMIYA_LOOP_AXIS } from '../../route/namba-sites';
import { northPart } from './field';

const ease=(x:number)=>x<0?0:x>1?1:x*x*(3-2*x);
const length=(a:Grade,b:Grade)=>Math.hypot(a.s-b.s,a.l-b.l);
const cumulative=(p:Grade[])=>{
  let d=0;
  return p.map((a,i)=>i?d+=length(p[i-1],a):0);
};
function points(row:Highway) {
  const pts=row[1] as number[],ends:Grade[]=[];
  for(let i=0;i<pts.length;i+=3)ends.push({s:pts[i],l:pts[i+1],h:pts[i+2]});
  return ends;
}
function sample(vertices:Grade[]){
  const out=[vertices[0]];
  for(let i=1;i<vertices.length;i++){
    const a=vertices[i-1],b=vertices[i],n=Math.ceil(length(a,b)/7);
    for(let j=1;j<n;j++)out.push({s:a.s+(b.s-a.s)*j/n,l:a.l+(b.l-a.l)*j/n,h:a.h+(b.h-a.h)*j/n});
    out.push(b);
  }
  return out;
}

export function ebisuLoop(ctx:GameContext,rows:Highway[],ground:(s:number)=>number){
  const frame=terminalSection(ctx.route);
  if(!frame)return;
  const {track}=ctx;
  const at=(s:number,l:number)=>(p:Grade)=>Math.abs(p.s-frame.mapS(s))<.01 && Math.abs(p.l-frame.mapL(l))<.01;
  const crossing=at(IMAMIYA_LOOP_AXIS,-1.5),east=at(9097.6,104.5),west=at(9165,-102.4);
  const line=rows.find(r=>points(r).some(crossing));
  if(!line)return;
  const branch=(check:(p:Grade)=>boolean)=>rows.find(r=>r!==line&&points(r).some(check));
  const on=branch(east),off=branch(west);
  if(!on||!off)return;
  const vertices=points(line);
  if(vertices.findIndex(east)>vertices.findIndex(west))vertices.reverse();
  const split=vertices.findIndex(at(9471,-203.1));
  if(split<0)return;
  // The OSM export splits the last 40 m of the exit from the approach
  // and gives it a new 12 m deck. It actually reaches the next street.
  const last=rows.find(r=>points(r).some(at(9349.8,-203.8))&&points(r).some(at(9385.8,-214.4)));
  const grades=sample(vertices.slice(0,split+1));
  const e=grades.findIndex(east),w=grades.findIndex(west),x=grades.findIndex(crossing);
  if(e<0||w<0||x<0)return;
  const distances=cumulative(grades);
  // Existing railhead, messenger, insulators and feeder stay untouched.
  // Leave room below the stiffener's bottom flange, 2.34 m below paving.
  const top=track.trackAt(grades[x].s).y+11.64;
  grades.forEach((q,i)=>{
    const run=Math.max(0,Math.abs(distances[x]-distances[i])-27);
    q.h=Math.max(q.h,top-ground(q.s)-.06*run);
  });
  const road=deckSections(track,ground,grades,10);
  const lane=4.8;
  const offset=(p:Section,d:number,r:number,lanes:1|2|3):Section=>({
    ...p,x:p.x+p.nx*d,z:p.z+p.nz*d,radius:r,loop:lanes,
  });
  const middle=road.slice(e,w+1).map((p,j)=>{
    const d=Math.min(distances[e+j]-distances[e],distances[w]-distances[e+j]);
    const f=ease(d/55);
    return offset(p,lane/2*(1-f),5+lane/2-f,3);
  });
  const arm=(row:Highway,index:number,dir:number,extension?:Highway)=>{
    const q=points(row);
    if(q[0].h<q.at(-1)!.h)q.reverse();
    if(extension){
      const end=points(extension);
      if(length(end[0],q.at(-1)!)>.02)end.reverse();
      q.push(...end.slice(1));
    }
    const p=sample(q),d=cumulative(p),total=d.at(-1)!;
    const start=road[index],initial=5+lane/2;
    const arm=deckSections(track,ground,p,lane);
    // Offset the first section by exactly one shoulder and a half lane.
    // Use the same normal at the fork. Blend back to the surveyed exit.
    for(let j=0;j<arm.length;j++){
      const r=arm[j],t=d[j]/total;
      const side=dir*(distances[index]+dir*d[j]);
      let k=index;
      while(road[k+dir]&&dir*distances[k+dir]<side)k+=dir;
      const a=road[k],b=road[k+dir]??a;
      const mix=a===b?0:(side-dir*distances[k])/Math.abs(distances[k+dir]-distances[k]);
      const u=a.x+(b.x-a.x)*mix,v=a.z+(b.z-a.z)*mix;
      const nx=a.nx+(b.nx-a.nx)*mix,nz=a.nz+(b.nz-a.nz)*mix;
      const lateral=(r.x-u)*nx+(r.z-v)*nz;
      const width=initial+ease(d[j]/54)*Math.max(.45,lateral-initial);
      const f=ease((t-.64)/.34);
      r.x+=(u+width*nx-r.x)*(1-f);
      r.z+=(v+width*nz-r.z)*(1-f);
      r.nx=nx;r.nz=nz;
      r.h=(start.h-.04)*(1-t)+.04;
      r.y=r.h+ground(r.s);
      r.loop=1;r.twoLanes=false;
      if(j===arm.length-1)r.groundJoin=true;
    }
    if(dir<0)arm.reverse();
    return arm;
  };
  const paths=[road.slice(0,e+1),arm(on,e,-1),middle,arm(off,w,1,last),road.slice(w)];
  for(const path of [paths[0],paths[4]])for(const p of path)p.loop=2;
  const rest=rows.filter(r=>r!==line&&r!==on&&r!==off&&r!==last);
  const tail=vertices.slice(split).flatMap(q=>[q.s,q.l,q.h]);
  if(tail.length>=6)rest.push([line[0],tail]);
  return {rest,paths};
}

export function expresswaySteel(ctx:GameContext,a:Section,b:Section,length:number){
  if(a.loop!==3||b.loop!==3)return;
  const rise=b.y-a.y, dist=Math.hypot(length,rise);
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  // The edge follows the shared road section. Only the inset webs use
  // rectangular steel panels so a bend cannot open a gap in the pavement.
  northPart(ctx.scene,'NM_Web',M((a.x+b.x)/2,(a.y+b.y)/2-1.8,(a.z+b.z)/2,
    yaw,Math.min(a.radius,b.radius)/6.4,1,dist,-Math.atan2(rise,length)));
  for(const side of [-1,1]){
    const n=Math.ceil(length/2.54);
    for(let j=0;j<n;j++){
      const t=j/n;
      const edge=(p:Section)=>[p.x+p.nx*side*p.radius,p.z+p.nz*side*p.radius];
      const [x,z]=edge(a),[u,v]=edge(b);
      northPart(ctx.scene,'NM_Rivet',M(x+(u-x)*t,a.y+rise*t,z+(v-z)*t,
        Math.atan2(u-x,v-z)+(side<0?Math.PI:0)));
    }
  }
}
