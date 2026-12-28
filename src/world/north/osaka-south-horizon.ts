// The high-rise silhouette is a reduced view of the same PLATEAU survey
// as the foreground. Below 24 m use the existing merged block geometry,
// with separate height distributions on each side of the railway.
import type { Vector3 } from 'three';
import type { GameContext } from '../../core/context';
import { distantFacadeKind, distantTile } from '../../render/urban-backdrop-finish';
import { type ChunkedBatch, M, P } from '../batch';
import { getTerrain } from '../terrain';
import survey from '../field/osaka-south-horizon.json';
import { terminalSection } from './namba';

export function osakaHorizon(ctx:GameContext,city:ChunkedBatch,enabled:boolean) {
  const frame=terminalSection(ctx.route);
  if(!frame)return;
  const ground=getTerrain(ctx);
  const start=frame.mapS(3210),direction=frame.rev?-1:1;
  const projected:{x:number;z:number;r:number}[]=[];
  const clear=(x:number,z:number,r:number)=>
    projected.every(o=>(o.x-x)**2+(o.z-z)**2>(o.r+r)**2);
  // Discard any footprint projected back into the textured town on a
  // tight bend. Include the end sections and the neighbouring stations.
  const axis=[];
  for(let s=1260;s<=10190;s+=40)axis.push(ctx.track.trackAt(frame.mapS(s)));
  for(const [u,v,w,d,bearing,h] of survey.blocks){
    const s=frame.mapS(u),l=frame.mapL(v);
    const {x,z}=ctx.track.at(s,l,0),r=Math.hypot(w,d)*.5;
    if(!clear(x,z,r)||axis.some(a=>(a.x-x)**2+(a.z-z)**2<(345+r)**2)||
       ground.riverNear(s,l,r)||ground.reliefY(s,l)>1.5)continue;
    projected.push({x,z,r});
    const skin=enabled?distantTile(distantFacadeKind(h,w,d,s)):undefined;
    const yaw=-ctx.track.trackAt(s).phi-bearing*Math.PI/180;
    const colour=[0xb0ada7,0xc3bdb3,0xb4b5b3,0xb3b7bc][Math.floor(h*10)%4];
    city.at(s).add('body',P.boxB,M(x,0,z,yaw,d,h,w),colour,skin);
  }
  return (s:number,l:number,p:Vector3,h:number,w:number,d:number)=>{
    const u=(s-start)*direction;
    if(u<0||u>=5030)return h;
    if(!clear(p.x,p.z,Math.hypot(w,d)*.5))return 0;
    const index=Math.floor(u/600)*2+(frame.mapL(l)>0?1:0);
    const [low,mid,high]=survey.rises[index];
    const a=(h-18)/(Math.abs(l)<700?90:140);
    return a<.32?low+(mid-low)*a/.32:mid+(high-mid)*(a-.32)/.68;
  };
}
