import type { Route } from '../route/types';

/** 形を変えず和歌山側だけで素材を調整する試作。空港・高野線・海側の稜線は対象外。 */
export function wakayamaRidgeFinish(route:Route):boolean {
  return route.coastalScenery===false && route.theme==='coast'
    && route.stations.some(st=>st.name==='紀ノ川')
    && route.stations.some(st=>st.name==='和歌山市');
}

function field(x:number,z:number,salt:number):number{
  const ax=Math.floor(x),az=Math.floor(z);
  const u=x-ax,v=z-az,fx=u*u*(3-2*u),fz=v*v*(3-2*v);
  const at=(ix:number,iz:number)=>{
    let h=Math.imul(ix+salt,0x9e3779b1)^Math.imul(iz-341,0x85ebca77);
    h=Math.imul(h^(h>>>15),0x7feb352d);
    return ((h^(h>>>16))>>>0)/4294967296;
  };
  const a=at(ax,az)*(1-fx)+at(ax+1,az)*fx;
  const b=at(ax,az+1)*(1-fx)+at(ax+1,az+1)*fx;
  return a*(1-fz)+b*fz;
}

/** 既存の山メッシュの頂点色だけ。ノイズ位置はワールド座標で固定する。 */
export function forestRidgeShade(x:number,y:number,z:number,layer:number):number {
  const canopy=field((x+y*.33)*.0052,(z-y*.27)*.0043,34+12*layer);
  const valley=field((x-y*.37)*.0014,(z+y*.52)*.0019,93+17*layer);
  const detail=.18-.035*layer;
  return 1+(canopy-.5)*detail+(valley-.5)*.23;
}
