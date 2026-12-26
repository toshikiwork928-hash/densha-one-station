import type { Route } from '../route/types';
import { GeoBatch, M, P } from './batch';

// 下り始発駅ごとの柵内の帯。密度・草丈・葉色・路肩色。上りも同じ駅間を参照。
type Edge = [number, number, number, number];
const isCoast=(name:string)=>'泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪'.split(' ').includes(name);
const edges: Record<string, Edge> = {
  '桜ヶ丘': [.86, .39, 0x78894a, 0x746d61],
  '泉佐野': [.23, .19, 0x879252, 0x756e60],
  '羽倉崎': [.34, .26, 0x849657, 0x807562],
  '吉見ノ里': [0.51, 0.32, 0x758846, 0x827b66],
  '岡田浦': [0.38, 0.28, 0x8b9457, 0x786e5c],
  '樽井': [0.58, 0.41, 0x919957, 0x877c69],
  '尾崎': [0.33, 0.29, 0x809052, 0x7c7564],
  '鳥取ノ荘': [0.51, 0.39, 0x738549, 0x817660],
  '箱作': [0.78, 0.49, 0x697f46, 0x726e52],
  '淡輪': [0.68, 0.45, 0x687f45, 0x706953],
  'みさき公園': [0.87, 0.56, 0x586f39, 0x665d47],
  '孝子': [0.83, 0.55, 0x536839, 0x615a46],
  '和歌山大学前': [0.58, 0.42, 0x677d48, 0x726750],
  '和歌山市': [0.37, 0.27, 0x808348, 0x797465],
  '紀ノ川': [0.28, 0.31, 0x858948, 0x776c5a],
};
export function southVerge(route: Route, lite: boolean) {
  const reverse = route.id.endsWith('-up');
  const stations = reverse ? [...route.stations].reverse() : route.stations;
  if (route.id!=='sakuragaoka'&&!stations.some(st => st.name === '羽倉崎' || st.name === '紀ノ川')) return;
  const runs = stations.slice(1).map((st,i) => ({
    a: isCoast(stations[i].name)?Math.min(st.platform.from,stations[i].platform.from):Math.min((st.platform.from+st.platform.to)/2, (stations[i].platform.from+stations[i].platform.to)/2),
    b: isCoast(stations[i].name)?Math.max(st.platform.from,stations[i].platform.from):Math.max((st.platform.from+st.platform.to)/2, (stations[i].platform.from+stations[i].platform.to)/2),
    edge: edges[stations[i].name],
  }));
  return (batch: GeoBatch, s: number, side: number, x: number, y: number, z: number,
    yaw: number, tilt: number, len: number) => {
    const edge = runs.find(r => s > r.a && s < r.b)?.edge;
    if (!edge) return;
    const [density, height, leaf, soil] = edge;
    // 柵中心から線路側へ。yaw は横軸が線路方向、ローカル +Z は線路右。
    const coord = (u: number, v: number, h: number) => [
      x+u*Math.cos(yaw)-side*v*Math.sin(yaw), y+u*Math.tan(tilt)+h,
      z-u*Math.sin(yaw)-side*v*Math.cos(yaw),
    ] as const;
    const strip = (v:number,h:number,w:number,t:number,color:number) =>
      batch.add('body',P.box,M(...coord(0,v,h),yaw,len-.012,t,w,0,tilt),color);
    strip(.32,-.022,.55,.105,soil);
    strip(.164,.038,.165,.043,0x504e42);
    strip(.285,.056,.086,.114,0xa39e8b);
    const seed = Math.floor(s/6)*137+side*71;
    const rand = (k:number) => { const v=Math.sin(seed+k*97)*43758.5453; return v-Math.floor(v); };
    if (rand(0) > density) return;
    const u = rand(1)*3-1.5, blades:number[]=[];
    for(let k=0;k<(lite?8:17);k++){
      const a=u+rand(k+3)*2-1, h=height*(.42+rand(k+21)), v=.37+rand(k+41)*.17;
      const l=coord(a-.092,v,.018), r=coord(a+.092,v,.018), top=coord(a+.24*rand(k+60)-.12,v+.04,h);
      blades.push(...l,...r,...top,...r,...l,...top);
    }
    batch.addTris('body',blades,rand(90)>.35?leaf:0x9d9758);
  };
}
