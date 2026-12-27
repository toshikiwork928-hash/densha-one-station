// The last platform row steps sideways into the narrower landings. Only
// these extra visual supports follow the cut. Door and waiting anchors
// stay on the full platforms in namba-terminal.
import type { GameContext } from '../../core/context';
import { GeoBatch, M, P } from '../batch';
import { PLATFORM_TOP } from '../platform-level';
import { northPart } from './field';
import { NAMBA_HALL_EDGE as lead, NAMBA_WEST_EAVE as west } from '../../route/namba-sites';
import type { TerminalPart } from './namba';

export { NAMBA_HALL_EDGE as HALL_EDGE } from '../../route/namba-sites';
/** 先細りの端と、全幅の床との継ぎ目（堺→なんばの基準座標）。 */
export const PAVING_JOIN = 9788;

export function terminalHall(ctx:GameContext,frame:GeoBatch,columns:number[],rows:number[]) {
  const {track,scene}=ctx;
  const part=(id:TerminalPart,s:number,l:number,z=0,w=1,d=1,flip=false)=>{
    const p=track.at(s,l,z);
    northPart(scene,id,M(p.x,p.y,p.z,(flip?Math.PI:0)-track.trackAt(s).phi,w,1,d));
  };
  const box=(s:number,l:number,z:number,w:number,h:number,d:number,c:number,material='body')=>{
    const p=track.at(s,l,z);
    frame.add(material,P.box,M(p.x,p.y,p.z,-track.trackAt(s).phi,w,h,d),c);
  };
  part('NM_RoofLot',9850,24);
  for(const x of [25.61,50.66]){
    for(const s of [9780.9,9802.69,9824.48]){
      part('NM_Cooler',s,x,9.965);
      part('NM_Pipeway',s,x,9.965);
    }
  }
  for(const x of [22.96,44.75]){
    const p=track.at(9765.1,x,9.965);
    northPart(scene,'NM_Cooler',M(p.x,p.y,p.z,Math.PI/2-track.trackAt(9765.1).phi));
  }
  for(let i=0;i<18;i++)part('NM_Hood',9772.83+i*3.328,west.lat+5.16,9.965);
  part('NM_PlantEnd',9839.22,24,9.965);
  for(let i=0;i<4;i++){
    for(const [j,t] of [13.6,48.4].entries()){
      const x=(i-1.5)*16.3;
      part((i+j+2)%3?'NM_Motor':'NM_MotorB',9850+t,24+x,9.965,1,1,(i+j)%2===0);
    }
  }
  for(const [i,cx] of columns.entries()){
    const at=cx+(i===0?.48:i===columns.length-1?-.51:2.52);
    const start=cx<west.lat?west.from:lead;
    if(start===lead){
      part('NM_Capital',9780,at,PLATFORM_TOP,.687,.687);
      part('NM_Apron',9780,at);
      // The first return of the guard is on the buffer side of the column.
      if(i%2===1)part('NM_Brace',9782.614,at+.662);
      if(i<columns.length-1){
        part('NM_Capital',i===2?9774.69:9772.29,at,PLATFORM_TOP,.636,.636);
        part('NM_Capital',9788.26,at-.08,PLATFORM_TOP,.83,.931);
      }
    }
    for(const s of rows)if(s>=start)part('NM_Capital',s,cx,PLATFORM_TOP);
    // Longitudinal beam, rolled bottom flange and light troughs.
    const mid=(start+10032)/2,length=10032-start;
    box(mid,cx,9.186,.298,.574,length,0x918571);
    box(mid,cx,8.917,.449,.086,length,0xbdaf99);
    for(const d of [-1,1]){
      box(mid,cx+d*1.4,8.792,.223,.24,length,0x8d8273);
      for(let s=start+5;s<10030;s+=10){
        box(s,cx+d*1.4,8.577,.284,.194,8.16,0xc2bba9);
        box(s,cx+d*1.4,8.446,.213,.075,8.074,0xfff2cf,'lamp');
      }
    }
  }
  for(const s of [9780,...rows]){
    const edge=s<west.from?west.lat:-26;
    box(s,(74+edge)/2,9.201,74-edge,.598,.357,0x8e8270);
    box(s,(74+edge)/2,8.956,74-edge,.072,.505,0xa09078);
  }
  // The smoke-glass strip over the inner hall starts behind the roof
  // parking. No translucent overlays where a solid deck blocks daylight.
  for(const [a,b] of [[-26,columns[0]],...columns.slice(1).map((v,i)=>[columns[i],v]),[columns.at(-1)!,74]]){
    for(let s=lead+10;s<9940;s+=20){
      const edge=s<west.from?Math.max(a,west.lat):a;
      if(b>edge)part('NM_Soffit',s,(edge+b)/2,0,(b-edge)/12);
    }
    for(let s=9950;s<=10030;s+=20){
      part('NM_Vault',s===10030?10026:s,(a+b)/2,0,(b-a)/12,s===10030?.6:1);
    }
  }
  for(const [s,a,b] of [[lead,west.lat,74],[west.from,-26,west.lat]]){
    box(s+.05,(a+b)/2,9.928,b-a,1.85,.416,0xbab7ac);
    box(s+.01,(a+b)/2,8.998,b-a,.24,.562,0xe0d7bb);
    box(s+.01,(a+b)/2,10.853,b-a,.155,.549,0xe5dfd3);
  }
  const mid=(lead+west.from)/2;
  box(mid,west.lat+.087,9.038,.174,.965,west.from-lead,0xa59682);
  box(mid,west.lat+.079,8.562,.298,.067,west.from-lead,0xcdc4b1);
}
