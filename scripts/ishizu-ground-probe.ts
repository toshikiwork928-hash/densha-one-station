import banks from '../tools/hamadera/shore.json';
// Test both map directions using reserved road widths, actual terrain and bridge support dimensions.
import assert from 'node:assert/strict';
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
Object.assign(globalThis, { window: chrome, location: { search: process.env.SCENERY_QUERY ?? '?pilot=tadaoka' },
  // Three's ImageLoader requires an image target even without an active WebGL context.
  document: { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }), createElement: () => ({ getContext: () => sink, style: {} }) }, matchMedia: () => ({ matches: false }) });

async function run(id: string) {
  const route = structuredClone(ROUTES[id]), track = buildTrack(route), scene = new Scene(), events = new EventBus();
  const ctx = { route, track, scene, events, camera: new PerspectiveCamera(), rng: createRng(), light: { night: 0, tunnel: 0 } } as GameContext;

  await loadOsmFor(route);
  const marker=route.coastalLandmarks!.find(o=>o.label==='石津川橋梁')!;
  const sign=(marker.reversed??route.id.endsWith('-up'))?-1:1;
  const frame=fieldAnchor(route); if(frame)hamaderaFrame.set(route,frame);
  const T=getTerrain(ctx), base=track.at(marker.s,2,0), t=track.trackAt(marker.s);
  let high=-Infinity,foot=Infinity,hits=0,span=0,near=Infinity;
  let oldGap=Infinity,headroom=Infinity,bankGap=Infinity,bankHits=0;
  const nearestPoint:number[]=[];
  // Match the bend and the narrower masonry beside the southern bearing.
  const crowns=banks.map((line,j)=>line.map(([x,y])=>{
    if(j || x<=-18 || x>=-10)return [x,y+(j*2-1)*4.5];
    if(y< -35)return [x+4.5*(.16+.32*Math.max(0,Math.min(1,(-y-46)/9))),y];
    const k=Math.max(0,Math.min(1,(-x-10)/4.652));
    return [x+.16*k*4.5,y+(k-1)*4.5];
  }));
  const lips=crowns.flatMap(line=>line.slice(1).map(([x,y],i)=>{
    const [x0,y0]=line[i],dx=x-x0,dy=y-y0;
    return (a:number,b:number)=>{
      const u=a-x0,v=b-y0;
      const k=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy)));
      return Math.hypot(u-dx*k,v-dy*k);
    };
  }));
  const detach=observeReservedRoad(ctx,(path,width)=>{
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],steps=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.20);
      if(Math.min(a.x,b.x)-base.x>90||Math.max(a.x,b.x)-base.x< -90||Math.min(a.z,b.z)-base.z>90||Math.max(a.z,b.z)-base.z< -90)continue;
      for(let j=0;j<=steps;j++){
        const k=j/steps, dx=(a.x+(b.x-a.x)*k-base.x)*sign, dz=(a.z+(b.z-a.z)*k-base.z)*sign;
        const x=dx*t.rx+dz*t.rz,z=dz*t.rx-dx*t.rz;
        for (const lip of lips) {
          const d=lip(x,-z)-width/2;
          if(d<bankGap){bankGap=d;nearestPoint.splice(0,4,x,-z,width,a.y??0);}
          if(d<0)bankHits++;
        }
        const gapTo=(cx:number,hw:number)=>Math.hypot(Math.max(0,Math.abs(x-cx)-hw),Math.max(0,Math.abs(Math.abs(z)-44.25)-.6))-width/2;
        const gap=z<0?gapTo(-7.08,.81):gapTo(-8.95,2.96);
        oldGap=Math.min(oldGap,gapTo(-8.95,2.96));
        near=Math.min(gap,near);
        if(gap<0)hits++;
        if(Math.abs(x+8.95)<3.06+width/2&&Math.abs(z)<45.2+width/2){
          span++;
          if(a.y!==undefined && b.y!==undefined) {
            const h=a.y+(b.y-a.y)*k;
            headroom=Math.min(headroom,base.y-2.6-h);
          }
        }
      }
    }
  });
  for(let y=-45;y<=45;y+=.25)for(let x=-11.91;x<=-5.99;x+=.2){
    const h=T.terrainY(marker.s+y*sign,2+x*sign)-base.y;
    high=Math.max(high,h);
    if(Math.abs(Math.abs(y)-44.25)<.61 && (y<0||Math.abs(x+7.08)<.81))foot=Math.min(foot,h);
  }
  buildCoastalLandmarks(ctx);buildStationLandmarks(ctx);buildTown(ctx);
  detach();releaseRoadVerge(ctx);releaseOsmData();
  console.log(id,JSON.stringify({bankGap,nearestPoint,bankHits,high,foot,hits,span,near,headroom,oldGap}));
  assert(bankHits===0 && bankGap>2.2 && Number.isFinite(bankGap));
  assert(foot>=-10.1&&high< -2.60);
  assert(hits===0&&near>.2);
  assert(span>0 && oldGap<0 && Number.isFinite(headroom) && headroom>=4.7);
}
for(const id of ['shiokaze','shiokaze-up'])await run(id);
