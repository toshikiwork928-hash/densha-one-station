import type { Route } from '../../route/types';

const coast=new Set('泉佐野 羽倉崎 吉見ノ里 岡田浦 樽井 尾崎 鳥取ノ荘 箱作 淡輪 みさき公園'.split(' '));
export function southName(name:string){
  return coast.has(name)||['りんくうタウン','関西空港','和歌山市','紀ノ川'].includes(name);
}
export function litConcourse(route:Route,name:string){
  return route.airportBridge?['泉佐野','りんくうタウン','関西空港'].includes(name):
    coast.has(name)&&route.stations.some(st=>st.name==='羽倉崎');
}

// Keep the published river and the coastal section separate on through trains.
export function releaseRanges(route:Route){
  const groups=route.airportBridge?[route.stations.filter(s=>litConcourse(route,s.name))]:
    [route.stations.filter(s=>s.name==='紀ノ川'||s.name==='和歌山市'),route.stations.filter(s=>coast.has(s.name))];
  return groups.filter(g=>g.length>1).map(g=>({from:g[0].platform.from,to:g.at(-1)!.platform.to}));
}

export function releaseExtent(route:Route){return releaseRanges(route)[0]}
