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
  if(q>3412&&q<3432&&frame.dir>0)return {s:frame.routeS(3426),west:0};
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

// Physical metres on the common alignment. Leave the surveyed Hamadera
// approach and all parcels on the Kishiwada side of Izumiotsu alone.
export function senshuParcel(q:number) {
  return q>=110 && q<5580 || q>=7810 && q<10600;
}
export function terraceStation(name:string){
  return ['泉大津','松ノ浜','北助松','高石','羽衣'].includes(name);
}

// Corresponding to the road-envelope samples in docs/takaishi-kit.md.
// Distances from the deck centre; local chainage and the west/east
// convention stay fixed on the reverse route. Keep the transverse beam.
export function terraceColumns(frame:ReturnType<typeof minatoFrame>,s:number,edges:[number,number],columns:number[]){
  if(!frame)return;
  const q=frame.physical(s), c=(edges[0]+edges[1])/2;
  if(q<240 || q>4200)return;
  const a=frame.dir>0?0:1,b=1-a;
  const setback=(west:number,east:number)=>{
    columns[a]=c-frame.dir*Math.min(Math.abs(c-columns[a]),west);
    columns[b]=c+frame.dir*Math.min(Math.abs(c-columns[b]),east);
  };
  if(q>=240&&q<365){
    // The two streets converge at the throat of Izumiotsu.
    const f=Math.min(1,Math.max(0,(q-250)/80));
    setback(8.6-4.4*f,7.8-3.1*f);
    if(columns.length===4){
      const k=Math.min(3.6,Math.abs(columns[a]-c)-2,Math.abs(columns[b]-c)-2);
      columns[2]=c-k;columns[3]=c+k;
    }
  }
  if(q>=3072&&q<3092)setback(16,9);
  if(q>=3372&&q<3412)setback(14,10.4-(q-3382)*.103);
  if(q>=3412&&q<3432){
    setback(10.2,6.45);
    if(frame.dir>0)columns[a]=Math.max(edges[0]+.85,c-10.2);
    if(columns.length===4)columns[frame.dir>0?2:3]=c-2.2*frame.dir;
  }
  if(q>=3432&&q<3492)setback(2.05-(q-3442)*.022,6.1);
  if(q>=3752&&q<3932)setback(1.04+(q-3762)*.0135,4);
  if(q>=4032&&q<4092)setback(3.1-(q-4042)*.043,4);
  if(q>=4132&&q<4192)setback(1.04+(q-4142)*.018,4);
}
