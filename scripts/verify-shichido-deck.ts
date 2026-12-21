import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene, Raycaster, Vector3 } from 'three';
import { EventBus } from '../src/core/events';
import type { GameContext } from '../src/core/context';
import { ROUTES } from '../src/route';
import { namba } from '../src/route/routes/namba';
import { buildTrack } from '../src/route/track';
import { buildNambaLandmarks, SHICHIDO_DECK as d } from '../src/world/namba-landmarks';
import { nambaFrame } from '../src/world/namba-frame';
import { sectionFrame } from '../src/world/section-frame';
import { getTerrain } from '../src/world/terrain';
import { buildOsmTown, loadOsmFor, osmFor, releaseOsmData, type OsmKit } from '../src/world/osm-town';
import { onPavement } from '../src/world/road-verge';
import { drawnRoadWidth } from '../src/world/road-collision';
import osm from '../src/data/osm/namba.json';

// OSMの駅前横断道路と自動車進入路の幅が記録されている。昇降設備の外接形状と照合。
type XY = [number,number];
const segments: {width:number,p:XY,q:XY}[]=[];
for (const row of osm.roads) {
  const pts=row[3] as number[];
  for(let i=0;i+3<pts.length;i+=2)
    if(Math.max(pts[i],pts[i+2])>=1640 && Math.min(pts[i],pts[i+2])<=1770&& Math.max(pts[i+1],pts[i+3])>=-100 && Math.min(pts[i+1],pts[i+3])<=0)
      segments.push({ width:drawnRoadWidth(row[0] as number,row[1] as number),p:[pts[i],pts[i+1]],q:[pts[i+2],pts[i+3]]});
}
const distance=(a:XY,p:XY,q:XY)=>{
  const dx=q[0]-p[0],dy=q[1]-p[1],t=Math.max(0,Math.min(1,((a[0]-p[0])*dx+(a[1]-p[1])*dy)/Math.max(1e-7,dx*dx+dy*dy)));
  return Math.hypot(a[0]-p[0]-t*dx,a[1]-p[1]-t*dy);
};
let minClear=Infinity;
const clear=(s0:number,s1:number,l0:number,l1:number)=>{
  for(let s=s0;s<=s1+.001;s+=.1) for(let l=l0;l<=l1+.001;l+=.1) {
    const gap=Math.min(...segments.map(r=>distance([s,l],r.p,r.q)-r.width/2));
    minClear=Math.min(minClear,gap);
    assert(gap>0.05, `road intrusion s=${s} l=${l} gap=${gap}`);
  }
};
clear(d.stairFoot,d.south,d.lat0,d.lat1);
clear(1694.85,1708.15,-15.2,-2.85);
clear(d.stairFoot-3,d.stairFoot+1,d.lat0-.2,-15);
clear(d.elevatorS-1.45,d.elevatorS+1.45,d.elevatorLat-1.1,d.elevatorLat+1.1);
for(const s of [1713.4,1740])for(const l of [d.lat0+.4,d.lat1-.4])clear(s-.3,s+.3,l-.3,l+.3);

// 道路中心線はデッキ投影の中を通り、桁下は4.5m以上。線路を渡るデッキではない。
const cross=segments.flatMap(r=>{
  const l=(d.lat0+d.lat1)/2;
  if((r.p[1]-l)*(r.q[1]-l)>0||r.p[1]===r.q[1])return [];
  const s=r.p[0]+(r.q[0]-r.p[0])*(l-r.p[1])/(r.q[1]-r.p[1]);
  return s>d.south&&s<d.turnFrom?[s]:[];
});
assert(cross.some(s=>s>1715&&s<1728));assert(d.floor-d.slab>=4.5);assert(d.lat1<-10);
const sink:any=new Proxy(()=>{}, {get:(_,k)=>k==='data'?new Uint8ClampedArray(4):sink,set:()=>true,apply:()=>sink});
Object.assign(globalThis,{window:{innerWidth:1080,innerHeight:850,devicePixelRatio:1},location:{search:''},document:{createElement:()=>({getContext:()=>sink,style:{}})},matchMedia:()=>({matches:false})});
const cases=[];
for(const route of Object.values(ROUTES)){
  const f=sectionFrame(namba,route);
  if(!f||!f.inR(d.south)||!f.inR(d.north))continue;
  const scene=new Scene(),track=buildTrack(route);
  const ctx={route,track,scene,events:new EventBus(),camera:new PerspectiveCamera(),state:{train:{s:0}},light:{night:0,tunnel:0}} as unknown as GameContext;
  const nctx=nambaFrame(ctx);assert(nctx);
  buildNambaLandmarks(nctx);
  scene.updateMatrixWorld(true);
  const near=scene.getObjectByName('namba-mall-near');assert(near);
  const T=getTerrain(nctx);
  function surface(s:number,l:number,height:number){
    const p=nctx!.track.at(s,l,0);p.y=T.groundY(s)+height+.035;
    const ray=new Raycaster(p,new Vector3(0,-1,0),0,.08);
    const hit=ray.intersectObject(near!,true);
    assert(hit.length,`${route.id} discontinuity at ${s},${l},${height}`);
    assert(Math.abs(hit[0].point.y-(p.y-.035))<.025);
  }
  // 直線・曲がり角・モール入口まで、実際の結合済み地面ジオメトリの床面を確認。
  for(let s=d.south+.2;s<d.north-.2;s+=.5)surface(s,(d.lat0+d.lat1)/2,d.floor);
  for(let l=d.mallFace+.52;l<d.lat0-.1;l+=.5)surface((d.turnFrom+d.north)/2,l,d.floor);
  surface((d.turnFrom+d.north)/2,d.mallFace+.455,d.floor+.28); // 入口下枠
  for(let i=0;i<30;i++){
    const step=d.stairFoot+(d.south-d.stairFoot)*(i+.5)/30;
    surface(step,(d.lat0+d.lat1)/2,d.floor*(i+1)/30);
  }
  surface(d.elevatorS, (d.elevatorLat+1.1+d.lat0)/2,d.floor); // EV踊り場
  // 交差道路の中心に新たな地上障害を置いていない。近景の桁下面に当たる。
  const c=cross.find(s=>s>1715&&s<1728)!;const p=nctx.track.at(c,(d.lat0+d.lat1)/2,0);p.y=T.groundY(c)+.1;
  const hit=new Raycaster(p,new Vector3(0,1,0),0,15).intersectObject(near,true);
  assert(hit.length && hit[0].point.y-T.groundY(c)>=4.5,route.id+' road blocked');
  const mapped=[f.mapS(c),f.mapL((d.lat0+d.lat1)/2)];
  assert(!route.reserved?.some(z=>!z.keepRoads&&mapped[0]>z.from&&mapped[0]<z.to&&mapped[1]>z.lat0&&mapped[1]<z.lat1),route.id+' cross road reserved');
  // 実際の沿線描画の道路中心帯も確認。駅前専用道路以外の全データは変更しない。
  await loadOsmFor(route);
  const data=osmFor(route)!;assert(data);
  const rows=data.roads.filter(r=>{
    const pts=r[3] as number[];
    return pts.some((s,i)=>i%2===0&&Math.abs(s-mapped[0])<160&&Math.abs(pts[i+1]-mapped[1])<160);
  });
  const batch={add(){},addColored(){},addTris(){}},chunks={at:()=>batch};
  buildOsmTown(ctx,{...data,roads:rows,buildings:[],areas:[],decks:[],highways:[]},{chunks,detail:chunks,shadowChunks:chunks,kit(){},house(){},shop(){},apartment(){},mansion(){}} as unknown as OsmKit,[]);
  assert(onPavement(ctx,p,.05),route.id+' missing OSM pavement under pedestrian deck');
  releaseOsmData();
  cases.push(route.id);
  console.log(route.id, 'deck + stairs + entrance + EV, ground-road clearance', (hit[0].point.y-T.groundY(c)).toFixed(3));
}
assert(cases.includes('namba')&&cases.includes('namba-up'));
console.log({cases,minGroundFootprintClearance:minClear,roadCross:cross,floor:d.floor});
