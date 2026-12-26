import type { Route } from '../../route/types';

// Airport amenities are unique to the airport layout. Izumisano also
// exists on main-line courses, where its materials must not change.
export function litConcourse(route:Route,name:string){
  return !!route.airportBridge && ['泉佐野','りんくうタウン','関西空港'].includes(name);
}

// Anchor against station names on both the short and through routes.
export function passExtent(route:Route){
  const stations=route.stations;
  const m=stations.find(st=>st.name==='みさき公園'),k=stations.find(st=>st.name==='紀ノ川');
  if(!m||!k||!stations.some(st=>st.name==='孝子'))return;
  return m.platform.from<k.platform.from
    ? {from:m.platform.from,to:k.platform.from}
    : {from:k.platform.to,to:m.platform.to};
}

export function releaseExtent(route:Route){
  const selected=route.stations.filter(s=>route.airportBridge?
    litConcourse(route,s.name):['紀ノ川','和歌山市','和歌山港'].includes(s.name)||s.name==='みさき公園'&&!!passExtent(route));
  if(selected.length<2)return;
  return {from:selected[0].platform.from,to:selected.at(-1)!.platform.to};
}
