import { Vector3, Matrix4 } from 'three';
import type { GameContext } from '../../core/context';
import { midriseOrigin } from '../shinimamiya-midrise';
import { hasNorthPart, northNeighbours, northPart } from './field';
import { terminalSection, type TerminalPart } from './namba';
import { physicalStreetIndex, type FrontageLane } from '../street-frontage';
import shopBounds from '../field/namba-shops.json';

// The renderer reserves the widest mitre on a street for its full
// length. Cover that strip as well as the nominal OSM width. In Namba
// an overhanging awning can otherwise graze the outside of a bend.
export function cornerClearance(ctx:GameContext,lanes:FrontageLane[]) {
  const f=terminalSection(ctx.route);
  if(!f||!hasNorthPart(ctx.scene,'NM_Row'))return;
  const s0=f.mapS(8310),s1=f.mapS(10130);
  const streets=lanes.filter(({pc})=>pc.some((s,i)=>!(i%2)&&(s-s0)*(s-s1)<0&&Math.abs(pc[i+1])<240));
  const expanded=streets.map(lane=>{
    let scale=1;
    const {pc,w,first,last}=lane;
    for(let i=2;i+3<pc.length;i+=2){
      const a=ctx.track.at(pc[i-2],pc[i-1],0),b=ctx.track.at(pc[i],pc[i+1],0),c=ctx.track.at(pc[i+2],pc[i+3],0);
      const u=b.clone().sub(a).normalize(),v=c.clone().sub(b).normalize();
      scale=Math.max(scale,Math.min(1.25,Math.sqrt(2/Math.max(.01,1+u.dot(v)))));
    }
    const max=Math.max(w,first,last)*scale+.12;
    return {...lane,w:max,first:max,last:max};
  });
  const index=physicalStreetIndex(expanded,(s,l)=>ctx.track.at(s,l,0));
  return (s:number,l:number,w:number,d:number,a:number)=>{
    const p=ctx.track.at(s,l,0);
    return index.intersectsBuilding(p.x,p.z,w,d,ctx.track.trackAt(s).phi+a-Math.PI/2);
  };
}

// The Osaka OSM extract uses enclosing rectangles. On a diagonal parcel
// the corners sometimes straddle the street. Preserve the measured centre,
// rotation and storeys. Only reduce the footprint, and only on this stretch.
const lots = new Set([97,99,104]);
function eligible(row:number[]) {
  const origin=midriseOrigin(row);
  return origin?.[0]==='namba'&&origin[1]>8390&&origin[1]<10030&&Math.abs(origin[2])<166&&
    lots.has(row[6])&&row[5]>=2&&row[5]<=14&&Math.max(row[2],row[3])<44;
}
export function compactLots(ctx:GameContext,source:number[][],placed:number[][],
                            valid:(row:number[])=>boolean){
  const added=new Set<number[]>();
  if(!hasNorthPart(ctx.scene,'NM_Row'))return added;
  const existing=new Set(placed),rows=placed.filter(eligible);
  if(!rows.length)return added;
  const frame=rows.map(r=>r[0]),lo=Math.min(...frame)-180,hi=Math.max(...frame)+180;
  const near=placed.filter(r=>r[0]>=lo&&r[0]<=hi);
  const hits=northNeighbours(ctx,near);
  const samples=source.filter(r=>eligible(r)&&!existing.has(r)).sort((a,b)=>
    b[5]-a[5]||midriseOrigin(a)![1]-midriseOrigin(b)![1]||midriseOrigin(a)![2]-midriseOrigin(b)![2]);
  for(const [s,l,w,d,angle,f,t] of samples){
    // Shallow setbacks on the wide side work better for shop-houses
    // than uniformly shrinking the short frontage below one room.
    for(const [u,v] of [[.91,.91],[.81,.98],[.98,.81],[.78,.78],[.64,.87],[.87,.64],[.65,.65],[.54,.54]]){
      const a=w*u,b=d*v;
      if(Math.min(a,b)<4.25||Math.max(a,b)>36||Math.max(a,b)>Math.min(a,b)*3.35)continue;
      const row=[s,l,a,b,angle,f,t];
      if(!valid(row)||hits(row,-.44,true))continue;
      added.add(row);
      break;
    }
  }
  return added;
}

// Baseline uses the generic house for h-class footprints even when OSM
// has 6-14 storeys. Keep all the dedicated station and landmark models.
// Never put an apartment in an unmeasured park or on a random filler lot.
export function urbanFrontage(row:number[],restored:boolean,gap:number) {
  if(!restored&&(!eligible(row)||gap>148||row[5]<4&&gap<48))return;
  const [, ,a,b,,floors,code]=row;
  const kind:TerminalPart=floors<=3?'NM_Row':floors<=6?'NM_Gallery':
    (code===99||code===104&&floors<10||Math.max(a,b)>24&&floors<10)?'NM_Rental':'NM_BrickFlats';
  return {kind,floors};
}

// Keep the six OSM lots and the single long row in the neighbour and
// random-sequence passes. Their walls come from east.py and city.py.
// midriseOrigin is canonical even on a through service heading south.
const eastLots=new Map([[9465.3,59.471],[9432,64.07],[9420.9,44.27],
  [9414.7,53.278],[9403,44.345],[9392.3,42.292]]);
export function eastBlock(ctx:GameContext,row:number[]){
  const key=midriseOrigin(row);
  if(key?.[0]==='namba'&&key[1]===9895.9&&Math.abs(key[2]-155.012)<.01)
    return hasNorthPart(ctx.scene,'NM_NambanakaEast');
  return !!key&&key[0]==='namba'&&Math.abs((eastLots.get(key[1])??Infinity)-key[2])<.01
    &&hasNorthPart(ctx.scene,'NM_EastRow');
}

// Projected eaves and laundry galleries can extend past the mapped
// rectangle. Include an extra strip on traditional houses, apartments
// and shops, leaving the measured centres in their original places.
export function frontageCheck(ctx:GameContext,rows:number[][],restored:Set<number[]>) {
  const houseEaves=.82;
  const mapped=rows.filter(row=>{
    const f=midriseOrigin(row);
    return f&&f[0]==='namba'&&f[1]>8340&&f[1]<10066&&Math.abs(row[1])<186;
  });
  const lots=new Map<number[],number[]>();
  for(const row of mapped){
    const [s,l,w,d,a,n,t]=row;
    // town-jp's bicycle shelter projects 2.8 m past apartments.
    let bay=0;
    if(!restored.has(row)){
      if(n<=3&&t===97&&w<40&&Math.abs(l)<64)bay=2.83;
      else if(n<=3||Math.min(w,d)<4.5||Math.max(w,d)>34)bay=n>=4||n===3&&w>16?1.34:houseEaves;
    }
    const shell=bay?[s,l,w+bay*2,d+bay*2,a,n,t]:row;
    lots.set(row,shell);
  }
  const test=northNeighbours(ctx,[...lots.values()]);
  const blocked=(row:number[],inset:number)=>{
    const shell=lots.get(row);
    if(!shell)return false;
    return test(shell,inset+(shell[2]-row[2])/2);
  };
  // Infill varies with the route. A wall can fit next to a measured lot
  // while its eaves still cut the gallery. Keep the original map, house
  // design and random window sequence. Fit only the unmeasured house.
  const neighbour=northNeighbours(ctx,[...mapped.filter(eligible),...restored]);
  const houseScale=(row:number[])=>{
    if(midriseOrigin(row)||!neighbour(row,-houseEaves))return 1;
    const side=Math.min(row[2],row[3]);
    return side/(side+2*houseEaves);
  };
  // Depending on the journey's start, an unmeasured house can occupy
  // one of the shop fronts on the pedestrian street. The inner alleys
  // and existing mapped lots remain separate. Test the rotated eaves.
  const axis=hasNorthPart(ctx.scene,'NM_NansanShops')&&terminalSection(ctx.route);
  const start=axis?axis.mapS(10000):0;
  const onNansan=(row:number[])=>{
    if(!axis||Math.abs(row[0]-start)>268||midriseOrigin(row))return false;
    const y=(row[0]-start)*(axis.rev?-1:1),x=axis.mapL(row[1]);
    if(x<68||x>244||y>115)return false;
    const a=row[4]*Math.PI/180,co=Math.abs(Math.cos(a)),si=Math.abs(Math.sin(a));
    const u=(row[2]*si+row[3]*co)/2+houseEaves,v=(row[2]*co+row[3]*si)/2+houseEaves;
    const hits=(x0:number,x1:number,y0:number,y1:number)=>x+u>x0&&x-u<x1&&y+v>y0&&y-v<y1;
    return hits(82,105,13,98)||shopBounds.some(([l,r,b,t])=>hits(l,r,b,t));
  };
  return {blocked,houseScale,onNansan};
}

export function placeFrontage(scene:GameContext['scene'],parent:Matrix4,lot:ReturnType<typeof urbanFrontage>,
                              w:number,d:number) {
  if(!lot||w<3.92||d<3.92||Math.max(w,d)>41||Math.max(w,d)>Math.min(w,d)*3.5)return false;
  // The long dimension is Y in Blender. Select an orientation inside
  // the rectangle. All ledges and canopies fit the 10 m by 14 m module.
  const yaw=w>d*1.06?Math.PI/2:0;
  const m=parent.clone().multiply(new Matrix4().makeRotationY(yaw));
  const x=((yaw?d:w)-.14)/10,z=((yaw?w:d)-.14)/14;
  const top=lot.kind==='NM_Row'?11.04:lot.kind==='NM_Gallery'?17.97:lot.kind==='NM_Rental'?28.35:33.3;
  const height=(3.08*lot.floors+(lot.kind==='NM_Row'?1.67:2.32))/top;
  return northPart(scene,lot.kind,m.scale(new Vector3(x,height,z)));
}
