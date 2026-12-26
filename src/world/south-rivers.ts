import type { GameContext } from '../core/context';
import { GeoBatch, M, P } from './batch';

// Match physical spans in both directions by adjacent stations, never by route offset.
const styles: Record<string, [number,number]> = {
  '吉見ノ里': [0x596e76, 0x98aaa6],
  '樽井': [0x4a5e6d, 0xa3afaf],
  '箱作': [0x66716a, 0x9eaa9e],
  '淡輪': [0x536663, 0x9caba4],
  'みさき公園': [0x615e52, 0x918879],
  '孝子': [0x686658, 0x939182],
  '紀ノ川': [0x524c47, 0x928879],
  '和歌山市': [0x526574, 0x92a4ab],
};

export function riverDetails(ctx: GameContext, batch: GeoBatch, from:number, to:number,
  bounds: (s:number)=>[number,number]) {
  const {route,track} = ctx;
  const up = route.id.endsWith('-up');
  const stations = up ? [...route.stations].reverse() : route.stations;
  const mid=(from+to)/2;
  const i=stations.findIndex(st=>up?st.platform.to<mid:st.platform.from>mid);
  const style=styles[stations[i-1]?.name];
  if (!style) return;
  // High and low stringers beside the existing posts, narrow coping and expansion plates.
  const panels = Math.ceil((to-from)/5);
  for(let j=0;j<panels;j++)for(const side of [-1,1]){
    const a=from+j*(to-from)/panels, b=from+(j+1)*(to-from)/panels;
    const point=(s:number,off:number,h:number)=>track.at(s,bounds(s)[side<0?0:1]+side*off,h);
    const along=(off:number,h:number,w:number,t:number,color:number)=>{
      const p=point(a,off,h), q=point(b,off,h), d=q.clone().sub(p);
      p.lerp(q,.5);
      batch.add('mbody',P.box,M(p.x,p.y,p.z,Math.atan2(d.x,d.z),w,t,d.length()+.01,-Math.asin(d.y/d.length())),color);
    };
    along(-.1,.79,.065,.056,style[0]);
    along(-.123,.546,.29,.082,style[1]);
    along(.012,-.19,.07,.18,style[0]);
    const p=point(a,.05,-.54);
    batch.add('mbody',P.box,M(p.x,p.y,p.z,-track.trackAt(a).phi,.15,1.08,.12),style[1]);
  }
}
