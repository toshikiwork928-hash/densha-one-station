import type {Route} from '../route/types';
import type {GameContext} from '../core/context';
import {Group} from 'three';
import {estuaryWater} from './field/ishizu-shore';
import {southFixtures,southAtlas} from './field/south';
import {reserveRoad} from './road-verge';

// Visual profile only. Never add this invented bridge to route data, which
// is also read by the timetable, track and rolling-noise systems.
const valley:NonNullable<Route['structures']>=[{
  kind:'bridge',from:1700,to:1860,piers:[1740,1780,1820],bridgeStyle:{color:0x436561},
}];
export function visualSpans(route:Route){
  return route.id==='sakuragaoka'?valley:route.structures??[];
}

export function sakuraValley(ctx:GameContext){
  if(ctx.route.id!=='sakuragaoka'||!southAtlas(ctx))return;
  const {track,scene}=ctx;
  const kit=southFixtures(ctx,scene);
  const yaw=-track.trackAt(1780).phi;
  const frame=new Group();
  frame.position.copy(track.at(1780,5.6,0));
  frame.rotation.y=yaw;
  frame.updateMatrixWorld();
  estuaryWater(ctx,frame,66);
  for(const side of [-1,1]){
    const road=side<0?-13:17;
    for(let s=1705;s<1860;s+=10){
      const p=track.at(s,2+side*4.45,0);
      kit.place('Warren',p.x,0,p.z,yaw);
    }
    for(let s=1685;s<1880;s+=10){
      const p=track.at(s,road,0);
      kit.place('LocalBridge',p.x,0,p.z,yaw);
    }
    reserveRoad(ctx,[1680,1880].map(s=>track.at(s,road,.083)),5);
    for(const s of [1740,1780,1820]){
      const p=track.at(s,road,0);
      kit.place('Brick',p.x,-6.5,p.z,yaw,3.75);
      kit.place('Shoe',p.x,-2.10,p.z,yaw);
    }
    for(let i=0;i<20;i++){
      const p=track.at(1780+side*65,2+(i-9.5)*8,0);
      kit.place('Levee',p.x,0,p.z,yaw+(side>0?Math.PI:0));
    }
  }
  kit.build();

  // Keep the service lanes free at both stations. Trees sit between the
  // mesh fence (5.1 m) and the inside kerb (10.5 m), outside the wire runs.
  for(const [a,b,side] of [[243,467,-1],[318,536,1],[836,971,-1],[1200,1380,1],
    [1580,1670,-1],[1890,1990,1],[2180,2360,-1],[2200,2380,1]]){
    const row=southFixtures(ctx,scene);
    for(let s=a;s<b;s+=(a<550?9.6:8)+2*Math.sin(s)){
      const p=track.at(s,side<0?-7.59:11.59,0);
      const mature=a<550;
      row.place(mature?(Math.sin(1.79*s)>0?'Sakura':'SakuraB'):s%5<2?'Spire':'Tree',p.x,0,p.z,s*1.34,
        mature?.975+.158*Math.cos(.51*s):2.24+.12*Math.cos(s));
    }
    for(let s=a;s<b;s+=2.15){
      const p=track.at(s,side<0?-6.25:10.25,0);
      row.place('Bush',p.x,0,p.z,s,1.23+.42*Math.sin(s));
    }
    row.build();
  }
}
