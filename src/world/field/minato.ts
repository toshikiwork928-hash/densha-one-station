import type { Route } from '../../route/types';
type Box=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>void;

// Route IDs also cover through services; use physical neighbours and the
// running order to distinguish the two fixed faces under the island platform.
export function minatoWest(route:Route):number{
  const i=route.stations.findIndex(st=>st.name==='湊'&&st.elevated&&st.island);
  if(i<1||i+1>=route.stations.length)return 0;
  const a=route.stations[i-1].name,b=route.stations[i+1].name;
  if(a==='石津川'&&b==='堺')return -1;
  if(a==='堺'&&b==='石津川')return 1;
  return 0;
}

export function minatoGate(box:Box,left:number,right:number,dy:number,west:number,lite:boolean){
  const depth=2.57;
  // Keep the old station and pavement footprint. Recess both entries into it.
  box((left+right)/2,dy+3,0,right-left-2*depth,6,35,0xd7d5cc);
  for(const side of [-1,1]){
    const isWest=side===west,edge=side===-1?left:right;
    const local:Box=(x,y,z,w,h,d,c)=>box(edge-side*x,dy+y,z*west,w,h,d,c);
    const half=isWest?3.7:3.05;
    for(const e of [-1,1]){
      const span=17.5-half;
      local(depth/2,3,e*(half+span/2),depth,6,span,0xb9bec0);
      local(-.025,.29,e*(half+span/2),.05,.58,span,0x807e75);
      local(depth/2,1.63,e*(half-.067),depth,3.26,.134,0xbdb9a9);
      local(depth/2,3.15,e*1.46,1.86,.055,.145,0xfaf1d5);
      local(depth-.13,1.45,e*half*.55,.16,2.5,half*.71,0x4b5152);
      local(depth-.24,1.39,e*half*.55,.071,2.54,.062,0xb1b3ab);
      if(!lite){
        local(-.045,3,e*12.9,.09,6,.12,0x727576);
        local(-.055,5.35,e*10.8,.11,.14,4.3,0x878788);
      }
    }
    local(depth/2,4.61,0,depth,2.78,2*half,0xb2b7ba);
    local(depth/2,3.24,0,depth,.12,2*half,0x817f72);
    local(depth-.021,1.60,0,.042,3.20,half*2,0x313337);
    local(depth/2,.068,0,depth,.13,half*2,0x877f75);
    local(depth/2,.143,.8,depth,.02,.29,0xf0be3f);
    local(-.08,3.22,0,.16,.135,2*half+.32,0x69665f);
    local(-.117,3.86,0,.24,.94,4.08,0x827f7b);
    for(let i=0;i<10;i+=(lite?2:1)){
      const y=3.43+i*.258;
      local(-.041,y,0,.098,.048,18,0x646e73);
    }
    if(isWest){
      // Grey metal cladding and exposed rainwater pipe at the west end.
      local(-.14,2.54,-5.15,.18,5.08,.16,0x696960);
      local(-.123,5.08,-6.12,.19,.18,2.13,0x696960);
    }else{
      local(-.21,5.75,0,.42,.44,9.32,0xd5d5cf);
      for(const z of [-5.55,5.55]){
        local(-.12,1.21,z,.24,1.46,.89,0x888984);
        local(-.14,2.74,z,.25,1.6,.086,0x7d8180);
      }
    }
  }
}

// Only the continuous elevated span from Ishizu river towards Sakai.
// Reserve the urban expressway, stairs, bridge gaps and other regions.
export function minatoWall(route:Route){
  const west=minatoWest(route);
  if(!west)return;
  const sta=route.stations.find(s=>s.name==='湊')!;
  const span=route.structures?.find(st=>st.kind==='viaduct'&&st.from<sta.stopS&&st.to>sta.stopS);
  if(!span||route.stations.some(s=>s.stopS>span.from&&s.stopS<span.to&&
    !['石津川','湊','堺'].includes(s.name)))return;
  return (a:number,b:number)=>a>=span.from&&b<=span.to;
}
