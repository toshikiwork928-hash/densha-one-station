// CPU pass over the actual OSM, land masks, town, route anchors and both GLBs.
// Canvas, image decoding and external background models are stand-ins here.
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ROUTES } from '../../src/route';
import { sectionFrame } from '../../src/world/section-frame';
import mainlandPoints from './mainland-points.json';
import plots from '../../src/data/garden-plots.json';
import { createRng } from '../../src/core/rng';
import { EventBus } from '../../src/core/events';
import { buildTrack } from '../../src/route/track';
import { trackSpan } from '../../src/route/service';
import { loadOsmFor, releaseOsmData, osmFor, waterMaskOf } from '../../src/world/osm-town';
import { loadSouth, southLandscape } from '../../src/world/field/south';
import { loadNorth, finishNorth } from '../../src/world/north/field';
import { loadHamadera } from '../../src/world/field/hamadera';
import { loadKoya, finishKoya } from '../../src/world/field/koya';
import { hasForest } from '../../src/world/field/vegetation';
import { loadGardenTrees } from '../../src/world/field/garden-trees';
import { buildTown } from '../../src/world/town-jp';
import { buildAirportTerminal } from '../../src/world/airport-terminal';
import { rinkuLawn } from '../../src/world/rinku-landmarks';
import { airportIslandTerrain } from '../../src/world/airport-island';
import { placeScenery, prepareSceneryModels } from '../../src/world/scenery';
import { GeoBatch } from '../../src/world/batch';
import { onPavement } from '../../src/world/road-verge';
// --- DOM の最小スタブ（canvas は描画命令を捨てる） ---
const sink: any = new Proxy(function () { /* noop */ }, {
  get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'height' ? 0 : k === 'data' ? new Uint8ClampedArray(4) : sink,
  set: () => true,
  apply: () => sink,
});
const canvas = () => ({ width: 0, height: 0, style: {}, getContext: () => sink, toDataURL: () => '' });
(globalThis as any).window = {};
(globalThis as any).document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  createElement: () => canvas(), getElementById: () => null, head: sink, body: sink };
const [quality,...ids]=process.argv.slice(2),low=quality==='low';
const fetch0=globalThis.fetch;
Object.assign(globalThis,{self:globalThis,innerHeight:low?758:720,innerWidth:low?393:1280,
  matchMedia:()=>({matches:low}),createImageBitmap:async()=>({width:4,height:4}),
  fetch:(u:any)=>u instanceof URL&&u.protocol==='file:'?Promise.resolve(new Response(
    readFileSync('src/world/field/'+u.pathname.split('/').pop()))):fetch0(u)});
THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
const grass:number[][]=[];
// Discard unrelated town triangles after preserving their placement decisions.
GeoBatch.prototype.add=function(){};
GeoBatch.prototype.addColored=function(){};
GeoBatch.prototype.addTris=function(key,vertices){if(key==='mapped-grass')grass.push(vertices)};
async function audit(id:string){
 const route=structuredClone(ROUTES[id]),track=buildTrack(route),scene=new THREE.Scene();
 const c:any={route,scene,track,events:new EventBus(),camera:new THREE.PerspectiveCamera(),rng:createRng(),
  renderer:{capabilities:{getMaxAnisotropy:()=>4},domElement:{height:low?568:720}},
  envState:{weather:'clear'},light:{night:0,tunnel:0}};
 grass.length=0;
 await loadOsmFor(route);
 await Promise.all([loadKoya(c,low),loadSouth(c,low),loadNorth(c,low),loadGardenTrees(c,low),loadHamadera(c,low)]);
 assert(hasForest(scene));
 airportIslandTerrain(c);
 if(route.airportBridge){
   c.state={train:{s:route.startS},t:0};
   buildAirportTerminal(c);
   assert(rinkuLawn(scene), 'Missing Rinku ground');
 }
 const town=buildTown(c),water=waterMaskOf(osmFor(route));
 finishKoya(c,[]);finishNorth(c);
 placeScenery(c,southLandscape(c)??prepareSceneryModels({}),town.trees,water);
 const sections=route.stations.slice(1).map((st,i)=>({name:[route.stations[i].name,st.name].sort().join('〜'),trees:0,grass:0}));
 const end=route.stations.at(-1)!.stopS;
 const nearest=(x:number,z:number)=>{
   let d=Infinity,q=0;
   for(const t of nodes){const e=(t.x-x)**2+(t.z-z)**2;if(e<d){d=e;q=t.s}}
   for(let i=0;i<2;i++){const a=track.trackAt(q);q+=(x-a.x)*a.rz-(z-a.z)*a.rx;}
   const t=track.trackAt(q);
   return {s:q,l:t.rx*(x-t.x)+t.rz*(z-t.z),part:q>end?sections.at(-1)!:sections[sections.findIndex((_,i)=>route.stations[i+1].stopS>=q)]};
 };
 const nodes=Array.from({length:Math.ceil(end/18)+1},(_,i)=>({s:i*18,...track.trackAt(i*18)}));
 const stats:Record<string,number>={};
 const alarms:any[]=[];
 // Compare physical root locations in the original station frame. Count
 // only the canonical gardens, never another plant merely in the same cell.
 const frame=sectionFrame(ROUTES.izumisano,route);
 const ref=ROUTES.izumisano.stations;
 const [first,split,last]=ref.slice(-3).map(st=>st.stopS);
 const gardens=frame?plots.izumisano.flatMap(([anchor,...row])=>{
   if(anchor<first || anchor>=last || !frame.inR(anchor))return [];
   const group=[];
   for(let i=0;i<row.length;i+=3){
     const s=frame.mapS(row[i]),l=frame.mapL(row[i+1]);
     group.push({key:row[i],pos:track.at(s,l,0),planned:town.trees.some(t=>t.gardenYaw!==undefined&&Math.abs(t.s-s)<.01&&Math.abs(t.lat-l)<.01),drawn:false});
   }
   return group;
 }):[];
 // Two existing road verges and two park trees at the mainland approach.
 // The origin here is the airport short route, including on inbound services.
 const coast=sectionFrame(ROUTES.airport,route);
 const rinku=coast?mainlandPoints.map(([s,l])=>({
   chain:s,pos:track.at(coast.mapS(s),coast.mapL(l),0),drawn:false
 })):[];
 let gardenCount=0,borderCount=0,hedgeCount=0,yardCount=0;

 for(const pts of grass)if(pts.length)nearest(pts[0],pts[2]).part.grass++;
 scene.updateMatrixWorld(true);
 const matrix=new THREE.Matrix4(),p=new THREE.Vector3();
 scene.traverse(o=>{
   if(o instanceof THREE.InstancedMesh){
     if(o.name==='North_Shell_Garden')gardenCount+=o.count;
     if(o.name==='North_Shell_Border')borderCount+=o.count;
     if(o.name==='South_Shell_Hedge')hedgeCount+=o.count;
     if(o.name==='South_Shell_Yard')yardCount+=o.count;
   }
   if(!(o instanceof THREE.InstancedMesh)||!/^(Canopy_(Tree|Bush|Spire)|Koya_Shell_(Tree|Bush|Spire|Fir|Oak))$/.test(o.name))return;
   stats[o.name]=(stats[o.name]??0)+o.count;
   for(let j=0;j<o.count;j++){
     o.getMatrixAt(j,matrix);matrix.premultiply(o.matrixWorld);p.setFromMatrixPosition(matrix);
     const {s,l,part}=nearest(p.x,p.z);part.trees++;
     if((o.name==='Canopy_Tree'||o.name==='Canopy_Spire')&&Math.abs(l)<35)for(const g of gardens)
       if(Math.hypot(g.pos.x-p.x,g.pos.z-p.z)<.01)g.drawn=true;
     if(o.name==='Canopy_Tree'&&Math.abs(l)<75)for(const plant of rinku)
       if(Math.hypot(plant.pos.x-p.x,plant.pos.z-p.z)<.02)plant.drawn=true;
     const b=route.airportBridge;
     const island=b&&(b.islandAtStart?s<b.to:s>b.from);
     const [lo,hi]=trackSpan(route,s),rail=track.at(s,l,0);
     // Track checks use roots. Pavement also checks common crowns below.
     const lane=s>=0&&s<=track.length&&Math.hypot(p.x-rail.x,p.z-rail.z)<.8&&l>lo-1.9&&l<hi+1.9&&Math.abs(rail.y-p.y)<4;
     const scale=new THREE.Vector3().setFromMatrixScale(matrix);
     const radius=o.name.startsWith('Canopy_')?Math.max(scale.x,scale.z)*(o.name.endsWith('_Tree')?.83:.68):0;
     const pavement=onPavement(c,p,radius+.04);
     if(island||pavement||lane)alarms.push([o.name,Math.round(s),+l.toFixed(2),island?'island':lane?'span':'pavement']);
   }
 });
 const plotsAtIharanosato=[gardens.filter(g=>g.key<split),gardens.filter(g=>g.key>=split)].map(points=>({
   available:points.length,planned:points.filter(g=>g.planned).length,drawn:points.filter(g=>g.drawn).map(g=>g.key)
 }));
 const rinkuRoots=coast?rinku.filter(p=>p.drawn).map(p=>p.chain):undefined;
 console.log(JSON.stringify({id,quality,sections,stats,alarms,gardenCount,borderCount,hedgeCount,yardCount,plotsAtIharanosato,rinkuRoots}));
 if(coast)assert.equal(rinkuRoots!.length,4,id+' りんくう本土側の街路樹・公園');
 assert.equal(alarms.length,0,id);
 if(gardens.length){
   assert(plotsAtIharanosato[0].drawn.includes(6003.85),id+' 鶴原〜井原里の基準木');
   assert(plotsAtIharanosato[1].drawn.includes(6950.91),id+' 井原里〜泉佐野の基準木');
 }

 releaseOsmData();
}
for(const id of ids.length?ids:Object.keys(ROUTES)){await audit(id);global.gc?.()}
