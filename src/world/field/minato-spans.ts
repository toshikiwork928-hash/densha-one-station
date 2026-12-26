import type { Route } from '../../route/types';

// Source coordinates in metres on the Shiokaze alignment. Road envelopes
// were measured after projecting the roads onto the game track. The bearings
// below are a fit to that projection, not a survey of structural dimensions.
export function minatoFrame(route:Route) {
  const i=route.stations.findIndex(st=>st.name==='湊');
  const mid=route.stations[i]?.platform;
  const dir=route.stations[i-1]?.name==='石津川' && route.stations[i+1]?.name==='堺'?1:
            route.stations[i-1]?.name==='堺' && route.stations[i+1]?.name==='石津川'?-1:0;
  if(!mid||!dir)return;
  const center=(mid.from+mid.to)/2;
  return {dir,physical:(s:number)=>9310+(s-center)*dir,routeS:(q:number)=>center+(q-9310)*dir};
}

// Keep the transverse beam over both posts. Where a street goes across the
// railway, move the whole bent along the track. Along a parallel lane, inset
// only the west post under the same beam. Never move the track or road.
export function minatoSupport(frame:ReturnType<typeof minatoFrame>,s:number) {
  if(!frame)return;
  const q=frame.physical(s);
  if(q<7980||q>10390)return;
  // The two directions sample a 20 m pitch 4 m apart.
  const bay=Math.floor(q/20)*20+10;
  let station=q, inset=0;
  if(bay>=8010&&bay<=8030)inset=.8;
  if(bay>=8430&&bay<=8470)inset=2;
  if(bay===9130){station=9126;inset=.6;}
  if(bay===9150)station=9150;
  if(bay===9170)station=9168;
  if(bay>=9450&&bay<=9550)inset=Math.max(1.85,3.5-Math.max(0,q-9510)*.037);
  if(bay>=9570&&bay<=9750)inset=Math.max(.39,1.24-(q-9570)*.0048);
  if(bay===10370){station=10368;inset=.18;}
  if(!inset&&station===q)return;
  return {s:frame.routeS(station),west:inset*frame.dir};
}
