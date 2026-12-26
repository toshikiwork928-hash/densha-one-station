import type { Route } from '../../route/types';

// Airport amenities are unique to the airport layout. Izumisano also
// exists on main-line courses, where its materials must not change.
export function litConcourse(route:Route,name:string){
  return !!route.airportBridge && ['泉佐野','りんくうタウン','関西空港'].includes(name);
}

export function releaseExtent(route:Route){
  const selected=route.stations.filter(s=>route.airportBridge?
    litConcourse(route,s.name):s.name==='紀ノ川'||s.name==='和歌山市');
  if(selected.length<2)return;
  return {from:selected[0].platform.from,to:selected.at(-1)!.platform.to};
}
