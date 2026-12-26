import { Color } from 'three';
import type { Route } from '../route/types';

// 2021年度航空写真の土地被覆に合わせた相対的な明度。下り左（山）/右（海）。
const cover: Record<string,[number,number]> = {
  '泉佐野':[0x878376,0x8e8980], '羽倉崎':[0x908861,0x938e7c],
  '吉見ノ里':[0x948b56,0x92915f], '岡田浦':[0x91896d,0x8d8980],
  '樽井':[0x7c864a,0x8b8873], '尾崎':[0x8f895a,0x988e7c],
  '鳥取ノ荘':[0x8e905b,0xb6a276], '箱作':[0x697540,0x859057],
  '淡輪':[0x717e42,0x908d78],
  'みさき公園':[0x4c6337,0x5a703e],
  '孝子':[0x435d36,0x51653b], '和歌山大学前':[0x5d7041,0x667a43],
  '紀ノ川':[0x928c79,0x918d79], '和歌山市':[0x828276,0x85867d],
};
export function southGround(route: Route) {
  if (!route.stations.some(s=>s.name==='羽倉崎'||s.name==='紀ノ川')) return;
  const up = route.id.endsWith('-up');
  const stations = up ? [...route.stations].reverse() : route.stations;
  const runs=stations.slice(1).map((next,i)=>{
    const prev=stations[i], [left,right]=cover[prev.name] ?? [0x96958c,0x96958c];
    const a=(prev.platform.from+prev.platform.to)/2,b=(next.platform.from+next.platform.to)/2;
    return {active:!!cover[prev.name],lo:Math.min(a,b),hi:Math.max(a,b),hill:new Color(left),sea:new Color(right)};
  });
  const river=runs.find((_,i)=>stations[i].name==='紀ノ川'&&stations[i+1].name==='和歌山市');
  const grass=new Color(0x83904e),gravel=new Color(0x807e70);
  const bank=new Color(0x6c754d), foot=new Color(0x665f4a);
  return (out:Color,s:number,l:number,dip=0)=>{
    const r=runs.find(k=>s>=k.lo&&s<k.hi);
    if (!r?.active) return;
    const offset=(l-2)*(up?-1:1), d=Math.abs(offset);
    const blend=Math.min(1,(s-r.lo)/160,(r.hi-s)/160);
    const tint=offset>0?r.sea:r.hill;
    out.lerp(tint,blend*(d<4?.12:d<40?.58:.76));
    if (dip>0) out.lerp(dip>1.5?foot:bank,Math.min(.65,dip*.8));
    // Wet-bank toe, worn shoulder and grass follow the actual channel
    // depression. Keep the two station aprons and level crossings clear.
    if(r===river&&s>r.lo+620&&s<r.hi-620&&Math.abs(s-(r.lo+r.hi)/2)<500){
      const reach=Math.min(1,(500-Math.abs(s-(r.lo+r.hi)/2))/65);
      const green=.5+.32*Math.sin(s*.028+offset*.089)+.18*Math.cos(.21*s-offset*.03);
      const near=Math.max(0,Math.min(1,(155-d)/38));
      if(dip<.45)out.lerp(d<9?gravel:grass,near*reach*(.23+.72*green)*(1-dip/.45));
    }
    // 大きな明暗の差。既存の細粒マップと同じ頂点で補間する。
    out.multiplyScalar(.97+.061*Math.sin(.026*s+.081*offset)*Math.cos(.016*s-.038*offset));
  };
}
