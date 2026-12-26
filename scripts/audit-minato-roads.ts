import { terraceColumns, minatoFrame, minatoSupport } from '../src/world/field/minato-spans';
import assert from 'node:assert/strict';
import { coastalDeckBounds } from '../src/world/structures';
// Survey only. Mirror the pillar generation in structures.ts and measure
// overlaps with the finished, reserved road envelope. The individual pavement
// triangles (curbs and bevels) still need inspection before changing a column.
import { hamaderaFrame, fieldAnchor } from '../src/world/field/placement';
import { PerspectiveCamera, Scene } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { createRng } from '../src/core/rng';
import { ROUTES } from '../src/route';
import { buildTrack } from '../src/route/track';
import { observeReservedRoad, releaseRoadVerge } from '../src/world/road-verge';
import { getTerrain } from '../src/world/terrain';
import { loadOsmFor, releaseOsmData } from '../src/world/osm-town';
import { buildStationLandmarks } from '../src/world/station-landmark';
import { buildCoastalLandmarks } from '../src/world/coastal-landmarks';
import { buildTown } from '../src/world/town-jp';

const sink: any = new Proxy(() => {}, {
  get: (_, k) => k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true, apply: () => sink,
});
const chrome = { innerWidth: 1080, innerHeight: 850, devicePixelRatio: 1 };
Object.assign(globalThis, { window: chrome, location: { search: process.env.SCENERY_QUERY ?? '' },
  // Three's ImageLoader requires an image target even without an active WebGL context.
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

async function run(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene(), events = new EventBus();
  const ctx = { route, track, scene, events, camera: new PerspectiveCamera(), rng: createRng(), light: { night: 0, tunnel: 0 } } as GameContext;

  await loadOsmFor(route);
  const marker=route.coastalLandmarks!.find(o=>o.label==='石津川橋梁')!;
  const sign=(marker.reversed??route.id.endsWith('-up'))?-1:1;
  const frame=fieldAnchor(route); if(frame)hamaderaFrame.set(route,frame);
  const T=getTerrain(ctx), bounds=coastalDeckBounds(ctx);
  type Point={x:number,z:number,y?:number};
  const lines:{a:Point;b:Point;w:number}[]=[];
  const stop=observeReservedRoad(ctx,(road,width)=>{
    for(let i=1;i<road.length;i++) lines.push({a:road[i-1],b:road[i],w:width});
  });
  buildCoastalLandmarks(ctx);buildStationLandmarks(ctx);buildTown(ctx);
  stop();
  const physical=(s:number)=>7307+sign*(s-marker.s);
  const stations=(process.env.SOUTH_PIERS?['泉大津','高石','浜寺公園']:['石津川','湊','堺']).map(name=>route.stations.find(t=>t.name===name)!.platform)
    .map(p=>physical((p.from+p.to)/2));
  // A separating axis for either box suffices. Use road reservation width,
  // not arbitrary centreline buffers or the parking stall exclusions.
  // Each row reports canonical s, signed offset, horizontal separation,
  // reserved width, deck height of the road and absolute transverse alignment.
  const count=[0,0], conflicts:number[][]=[];
  const fitFrame=minatoFrame(route);
  assert(fitFrame);
  for(const st of route.structures??[]){
   if(st.kind!=='viaduct'||st.split)continue;
   let last=st.from;
   for(let nominal=st.from+12;nominal<st.to-4;nominal+=20){
    const fit=minatoSupport(fitFrame,nominal);
    const s=fit?.s??nominal,west=fit?.west??0;
    if(fit)assert(s>st.from && s<st.to && !route.reserved?.some(k=>k.noPiers&&s>k.from&&s<k.to));
    const q=physical(s);
    if(q<stations[0]||q>=stations[2]||route.reserved?.some(k=>k.noPiers&&s>k.from&&s<k.to))continue;
    const [left,right]=bounds(s), c=(left+right)/2;
    const columns=[left+1.7+Math.max(0,west),right-1.7+Math.min(0,west),...(right-left>18?[c-3.6,c+3.6]:[])];
    terraceColumns(fitFrame,s,[left,right],columns);
    const order=columns.slice().sort((a,b)=>a-b);
    assert(order.every((l,i)=>l>=left+.5&&l<=right-.5&&(!i||l-order[i-1]>1.25)));
    if(fit)assert(s-last>=13 && s-last<=25 && columns[1]-columns[0]>=5);
    last=s;
    for(const l of columns){
      const base=Math.min(T.groundY(s),T.terrainY(s,l))-.5,top=T.trackY(s)-1.1;
      if(top-base<=.2)continue;
      count[q>=stations[1]?1:0]++;
      const p=track.at(s,l,0),{rx,rz}=track.trackAt(s);
      let min=Infinity,info;
      for(const {a,b,w} of lines) {
        if(p.x<Math.min(a.x,b.x)-w-1||p.x>Math.max(a.x,b.x)+w+1||p.z<Math.min(a.z,b.z)-w-1||p.z>Math.max(a.z,b.z)+w+1)continue;
        const len=Math.hypot(b.x-a.x,b.z-a.z);
        if(len<1e-4)continue;
        const u=(b.x-a.x)/len, v=(b.z-a.z)/len,dx=p.x-(a.x+b.x)*.5,dz=p.z-(a.z+b.z)*.5;
        const axis=(x:number,z:number)=>Math.abs(x*dx+z*dz)-.5*(Math.abs(x*rx+z*rz)+Math.abs(z*rx-x*rz)+len*Math.abs(x*u+z*v)+w*Math.abs(z*u-x*v));
        const sep=Math.max(axis(rx,rz),axis(-rz,rx),axis(u,v),axis(-v,u));
        if(sep>=0 || sep>=min)continue;
        const k=Math.min(1,Math.max(0,.5+(dx*u+dz*v)/len));
        const y=(a.y??0)*(1-k)+(b.y??0)*k;
        if(y<base||y>top)continue;
        min=sep;
        info=[q,(l-2)*sign,sep,w,y,Math.abs(u*rx+v*rz)].map(n=>+n.toFixed(3));
      }
      if(info)conflicts.push(info);
    }
   }
  }
  console.log(JSON.stringify({id,stations,count,conflicts}));
  if(process.env.CHECK_PIERS)assert(count.every(n=>n>0)&&conflicts.length===0,id);
  releaseRoadVerge(ctx);releaseOsmData();
}
for(const id of process.argv.length>2?process.argv.slice(2):['shiokaze','shiokaze-up','izumisano-namba','namba-izumisano'])await run(id);
