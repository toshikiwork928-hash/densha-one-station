import type { GameContext } from '../../core/context';
import { M } from '../batch';
import { getTerrain } from '../terrain';
import { hasNorthPart, northPart } from './field';
import { terminalSection } from './namba';

// End supports, measured along the original Nankai line. The wide spans
// cover both carriageways near Shin-Imamiya, JR, R25, and the street grid.
// Between them use a continuous rhythm independent of the direction in
// which Three builds the rest of the route.
const openings=[
  [8446,8490],[8513,8558],[8603,8635],[8766,8797],[8878,8901],
  [8947,8979],[9074,9103],[9140,9167],[9274,9299],[9433,9460],[9539,9566],
];
const lo=8410, hi=9725;
export function terminalSpans(ctx:GameContext, st:{from:number;to:number},
                              bounds:(s:number)=>[number,number], fallback:(s:number)=>void){
  const frame=terminalSection(ctx.route);
  if(!frame)return;
  const {mapS,mapL,rev}=frame;
  if(st.to<Math.min(mapS(lo),mapS(hi))||st.from>Math.max(mapS(lo),mapS(hi)))return;
  const {scene,track}=ctx,T=getTerrain(ctx);
  const insert=(s:number)=>{
    if(s<st.from||s>st.to)return;
    if(!hasNorthPart(scene,'NM_Bent'))return fallback(s);
    const [left,right]=bounds(s),c=(left+right)/2;
    const top=T.trackY(s)-1.1, yaw=-track.trackAt(s).phi;
    const place=[left+1.7,right-1.7];
    // Multiple columns, not a 50 m cantilever below the terminal fan.
    const n=Math.max(1,Math.ceil((right-left-3.4)/11));
    for(let i=1;i<n;i++)place.push(left+1.7+(right-left-3.4)*i/n);
    for(const l of place) {
      const v=track.at(s,l,0),g=T.terrainY(s,l);
      northPart(scene,'NM_Bent',M(v.x,g,v.z,yaw,1,(top-g-.76)/12,1));
    }
    const v=track.at(s,c,0);
    northPart(scene,'NM_Headstock',M(v.x,top,v.z,yaw,(right-left-.07)/20));
  };
  // The shop units and their transoms fit exactly between these same
  // piers. A full bay remains open to the covered passage inside.
  function shopBay(start:number,pitch:number,index:number){
    const u=start+pitch/2,s=mapS(u);
    if(s<st.from||s>st.to||!hasNorthPart(scene,'NM_Cafe'))return;
    const yaw=-track.trackAt(s).phi,g=T.groundY(s);
    const stop=Math.min(T.trackY(mapS(start)),T.trackY(mapS(start+pitch)))-g-1.12;
    const west=-2.77,east=15.39+Math.max(0,u-9377)*.068;
    const platform=track.at(s,mapL((west+east)/2),0);
    northPart(scene,'NM_Arcade',M(platform.x,g,platform.z,yaw,(east-west+3.3)/20,1,(pitch-.01)/17));
    for(const face of [-1,1]){
      const x=mapL(face<0?west:east);
      const turn=yaw+((face<0)!==rev?Math.PI:0);
      const v=track.at(s,x,0);
      if((u>9221&&u<9238)||(u>9358&&u<9375)){
        northPart(scene,'NM_Brick',M(v.x,g+stop-.04,v.z,turn,1,1,(pitch-3.72)/16));
        continue;
      }
      const length=(pitch-(u>9419?2.73:2.17))/16;
      northPart(scene,(index+face*2+5)%3?'NM_Cafe':'NM_Outlet',M(v.x,g,v.z,turn,1,1,length));
      northPart(scene,'NM_Lintel',M(v.x,g+5.88,v.z,turn,1,stop-5.88,length));
    }
  }
  function between(a:number,b:number){
    const n=Math.max(1,Math.round((b-a)/19));
    for(let i=0;i<=n;i++)insert(mapS(a+(b-a)*i/n));
    if(a===9103||a===9167||a===9299)for(let j=0;j<n;j++)shopBay(a+(b-a)*j/n,(b-a)/n,j);
  }
  let from=lo;
  for(const [a,b] of openings) {
    between(from,a);
    from=b;
    // Individual chord lengths follow the curve, including the outside
    // girders where the fan expands. Underside stays above JR wires.
    const center=(a+b)/2, dist=b-a, strips=Math.ceil(dist/4);
    const e=bounds(mapS(center)),n=Math.ceil((e[1]-e[0])/3.65);
    if(a===8947&&hasNorthPart(scene,'NM_BlueSpan')){
      const s=mapS(center);
      for(const x of [e[0]-.227,e[1]+.227]){
        const at=track.at(s,x,0);
        northPart(scene,'NM_BlueSpan',M(at.x,at.y,at.z,-track.trackAt(s).phi));
      }
    }
    for(let k=0;k<n;k++){
      const point=(u:number)=>{
        const s=mapS(a+dist*u/strips),[l,r]=bounds(s);
        return track.at(s,l+(r-l)*(k+.5)/n,-1.1);
      };
      for(let i=0;i<strips;i++){
        const s=mapS(a+dist*(i+.5)/strips);
        if(s<st.from||s>st.to)continue;
        const p=point(i),q=point(i+1),yaw=Math.atan2(q.x-p.x,q.z-p.z);
        const d=p.distanceTo(q);
        northPart(scene,'NM_Stringer',M((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,yaw,
          1,1,d/4,-Math.asin((q.y-p.y)/d)));
      }
    }
  }
  between(from,hi);
  const undercroft=hasNorthPart(scene,'NM_CityPassage');
  // The load-bearing shop walls replace the free-standing bents here.
  // A second set of generic piers would cross the road at an angle.
  return (s:number)=>(s-mapS(lo-8))*(s-mapS(hi+8))<=0||
    undercroft&&(s-mapS(9760))*(s-mapS(10032))<=0;
}
