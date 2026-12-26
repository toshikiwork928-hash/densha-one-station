import type { GameContext } from '../../core/context';
import type { GeoBatch } from '../batch';
import { getTerrain } from '../terrain';
import { osmReady } from '../osm-town';
import { RIVER_WATER } from '../river';

// Stone/concrete facing follows the loaded bank on BOTH sides of the skew
// crossing. In the northbound frame, x points east and s points north.
// Use the actual water contour, not the rectangular railway bridge limits.
export function ishizuBanks(ctx:GameContext,batch:GeoBatch,bridge:number,dir:number,center:number,lite:boolean) {
  if(!osmReady(ctx.route))return 0;
  const terrain=getTerrain(ctx), track=ctx.track;
  let panels=0;
  for (const side of [-1,1]) {
    function column(x:number){
      const lat=center+dir*x;
      const s=(u:number)=>bridge+dir*side*u;
      const depth=(u:number)=>terrain.riverDepth(s(u),lat);
      // Search inwards from dry land. Reject a missing/wrong water polygon.
      let u=97;
      while(u> -22 && depth(u)<-RIVER_WATER)u--;
      if(u<=-22 || u>=96 || depth(u-5)<4.5)return null;
      let hi=u+1;
      for(let i=0;i<6;i++){const m=(hi+u)/2;if(depth(m)<-RIVER_WATER)hi=m;else u=m;}
      const wet=(u+hi)/2;
      const pt=(du:number,h:number)=>{
        const q=s(wet+du),p=track.at(q,lat,0);
        p.y=terrain.dryY(q)+h;
        return p.toArray();
      };
      // Keep the crest just inside the bank. The waterline is buried in
      // the facing to avoid a slit at the coarser terrain grid's submerged edge.
      return {wet,pt};
    }
    const step=lite?4:2;
    let a=column(-60);
    for(let x=-60+step;x<=60;x+=step){
      const b=column(x);
      if(a&&b&&Math.abs(a.wet-b.wet)<step*1.5){
        const strip=(u:number,y:number,v:number,z:number,color:number)=>{
          const l=a!.pt(u,y),r=b.pt(u,y),p=b.pt(v,z),q=a!.pt(v,z);
          batch.addTris('coastal',side<0 ? [...l,...r,...p,...l,...p,...q] :
            [...l,...p,...r,...l,...q,...p],color);
        };
        const tint=((x+60)/step)%5;
        strip(5.35,-.38,4.72,.12,0x9b988d);
        strip(4.72,.12,3.89,.12,0xbcb9aa);
        strip(3.89,.12,3.89,-.16,0x7e8076);
        strip(3.89,-.16,3.58,-.16,0xa5a398);
        strip(3.58,-.16,.35,-2.87,[0x928f84,0x9a998d,0x979689,0x8c8c80,0x969688][tint]);
        if(!lite){
          strip(.35,-2.87,.23,-2.96,0x696c61);
          strip(.23,-2.96,-.23,-3.35,0x707769);
          strip(-.23,-3.35,-1.43,-4.4,0x434f49);
        }else strip(.35,-2.87,-1.43,-4.4,0x525c50);
        panels++;
      }
      a=b;
    }
  }
  return panels;
}
