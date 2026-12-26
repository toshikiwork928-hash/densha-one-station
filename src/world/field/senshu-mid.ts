import type { GameContext } from '../../core/context';
import type { Object3D } from 'three';
import { M } from '../batch';
import { northPart } from '../north/field';

const stops='泉大津 忠岡 春木 和泉大宮 岸和田 蛸地蔵 貝塚 二色浜 鶴原 井原里 泉佐野'.split(' ');
export const midStation=(name:string)=>stops.slice(1,-1).includes(name);

export function midRange(ctx:GameContext){
  const centers=ctx.route.stations.filter(st=>stops.includes(st.name)).map(st=>{
    const c=(st.platform.from+st.platform.to)/2;
    return {c,boundary:!midStation(st.name)};
  });
  if(centers.length<2)return;
  const a=centers[0],b=centers.at(-1)!;
  return {from:a.c+(a.boundary?142:0),to:b.c-(b.boundary?142:0)};
}

export function midRoof(ctx:GameContext,parent:Object3D,name:string,x:number,y:number,width:number,length:number,pitch:number,opening?:number){
  if(!midStation(name)||name==='岸和田')return;
  const finish=['春木','鶴原'].includes(name)?'Ash':['貝塚','二色浜','井原里'].includes(name)?'Enamel':'Ivory';
  const cuts=[-length/2];
  for(let z=4-length/2;z<=length/2-4;z+=pitch) cuts.push(z);
  cuts.push(length/2);
  for(let i=1;i<cuts.length;i++){
    const d=cuts[i]-cuts[i-1],n=Math.round(d/4);
    for(let j=0;j<n;j++){
      const z=cuts[i-1]+(j+.5)*d/n;
      if(opening!==undefined&&Math.abs(z-opening)<6+d/n/2)continue;
      northPart(ctx.scene,finish,M(x,y,z,0,width/4.6,1,(d/n-.16)/4),parent);
    }
  }
}

export function midEdge(ctx:GameContext){
  const range=midRange(ctx);
  if(!range)return;
  return (a:number,b:number,side:number,bounds:(s:number)=>[number,number],river:boolean)=>{
    const pitch=river?2.5:4;
    const edge=(s:number)=>bounds(s)[side<0?0:1];
    for(let u=a;u+pitch<=b;u+=pitch){
      const s=u+pitch/2;
      if(u<range.from||u+pitch>range.to||Math.abs(edge(u+pitch)-edge(u))>.04)continue;
      const p=ctx.track.at(s,edge(s)-side*(river?0:.294),0);
      northPart(ctx.scene,river?'River':'Wall',M(p.x,p.y,p.z,-ctx.track.trackAt(s).phi+(side>0?Math.PI:0),1,1,1));
    }
  };
}
