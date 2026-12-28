// Surveyed ground stations. X is east, Z is towards Wakayama, Y uses the existing track datum.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import type { Station } from '../../route/types';
import { FONT } from '../../core/config';
import { canvasTex } from '../canvas-tex';
import { onLight } from '../batch';
import { stationFinish } from '../station-finish';
import { PLATFORM_TOP } from '../platform-level';
import { viaductClearance } from '../viaduct-clearance';
import type { Terrain } from '../terrain';
import { reserveParking } from '../road-verge';
import { catenaryPoles } from '../catenary';
import { readFieldGlb } from './hamadera';
import { mountStationKit } from './station-pilot';
import plans from './ground-stations.json';

type Name = keyof typeof plans;
type Court = { x:number; z:number; nx:number; nz:number; rw:number; rl:number };
type Frame = { name:Name; low:boolean; s:number; lat:number; sign:number; courts:Court[] };
type Kit = { root:THREE.Group; low:boolean; frames:Frame[] };
const loaded = new WeakMap<THREE.Scene,Kit>();
const adjacent = {忠岡:'春木', 和泉大宮:'岸和田', 孝子:'和歌山大学前'};

function frames({route}: GameContext,low:boolean) {
  const out:Frame[]=[];
  for (const name of Object.keys(plans) as Name[]) {
    const i=route.stations.findIndex(st=>st.name===name);
    const j=route.stations.findIndex(st=>st.name===adjacent[name]);
    if (i<0 || j<0 || Math.abs(i-j)!==1) continue;
    const st=route.stations[i], {from,to}=st.platform;
    const s=(from+to)/2, sign=i-j;
    if (st.layout!=='relative' || st.elevated || st.platformOpp || plans[name].slab!==PLATFORM_TOP ||
        Math.abs(to-from-(name==='孝子'?145:220))>.001) continue;
    if (name==='孝子' ? st.structure?.link!=='crossing' || !route.crossings?.some(c=>
        c.foot && c.roadWidth===3 && Math.abs((s-c.s)*sign+78.5)<.001) : st.structure) continue;
    out.push({name,s,lat:2,sign,low,courts:[]});
  }
  return out;
}

export async function loadGroundStations(ctx: GameContext,low: boolean) {
  const targets=frames(ctx,low);
  if (!targets.length) return;
  const south=targets.some(f=>f.name==='孝子');
  try {
    const url=south
      ? low ? new URL('./station-kyoshi-lite.glb.gz',import.meta.url) : new URL('./station-kyoshi.glb.gz',import.meta.url)
      : low ? new URL('./station-senshu-lite.glb.gz',import.meta.url) : new URL('./station-senshu.glb.gz',import.meta.url);
    const root=await readFieldGlb(url);
    for (const {name} of targets) {
      const plan=plans[name];
      for (const id of new Set([...plan.pieces,...plan.strips.map(r=>String(r[0]))])) {
        const m=root.getObjectByName('Shell_'+id);
        if (!(m instanceof THREE.Mesh) || !m.geometry.attributes.position ||
            !(m.material instanceof THREE.MeshStandardMaterial)) throw Error('missing '+id);
      }
    }
    loaded.set(ctx.scene,{root,low,frames:targets});
  } catch (e) {
    console.warn('地上駅の部材を読み込めないため従来の駅舎を使います',e);
  }
}

export function groundStation(scene:THREE.Scene,name:string) {
  return loaded.get(scene)?.frames.find(f=>f.name===name);
}

export function groundCourts(ctx:GameContext,T:Terrain,name:Name) {
  const frame=groundStation(ctx.scene,name);
  if (!frame) return;
  const areas=viaductClearance(ctx.track,T);
  for(const box of frame.courts)areas.add({...box,bottom:-3,top:100});
  return areas;
}

export function platformFurniture(frame:Frame,sx:number) {
  // Convert authored positions to the existing (possibly reversed) slab frame.
  const row=plans[frame.name].furniture.find(r=>r[0]===-sx*frame.sign)!;
  const along=(i:number)=>(row[i] as number[]).map(z=>z*frame.sign);
  return {colour:Number(row[1]), benches:along(2), machines:along(3)};
}

// Reuse the north-line convention for a slab with a site-specific surface.
// The mask uses the actual columns and asymmetric roof extents. Only texture
// coordinates change. Platform geometry, picking, trim and door levels are kept.
export function groundPaving(frame:Frame,sx:number,slab:THREE.Mesh<THREE.BoxGeometry>) {
  const plan=plans[frame.name],side=-sx*frame.sign;
  const {width,depth}=slab.geometry.parameters;
  const {position:p,uv,normal}=slab.geometry.attributes;
  for(let i=0;i<p.count;i++){
    if(normal.getY(i)>.99) uv.setXY(i,.5-sx*p.getX(i)/width,.5-frame.sign*p.getZ(i)/depth);
    else uv.setXY(i,0,0);
  }
  const asphalt=frame.name==='孝子', jointed=frame.name==='和泉大宮';
  const m=stationFinish(new THREE.MeshLambertMaterial({name:'platform-slab',
    color:asphalt?0x81817e:jointed?0xb9b4a9:0xc8bba4}));
  m.userData.northPaving=true;
  const strip=plan.strips.find(r=>r[2]===side);
  const low=frame.low,len=low?1024:2048;
  m.map=canvasTex(low?32:64,len,(g,w,h)=>{
    g.fillStyle='#ffffff';g.fillRect(0,0,w,h);
    g.scale(w/width,h/depth);g.translate(-3.54,depth/2);
    function shade(l:number,r:number,a:number,b:number,opacity:number) {
      const s=g.createLinearGradient(l,0,r,0);
      s.addColorStop(0,'rgba(27,43,58,0)');
      s.addColorStop(.21,'rgba(27,43,58,'+opacity*.69+')');
      s.addColorStop(.92,'rgba(27,43,58,'+opacity+')');
      s.addColorStop(1,'rgba(27,43,58,'+opacity*.74+')');
      g.fillStyle=s;g.fillRect(l,a,r-l,b-a);
    }
    if(strip)shade(3.74,8.7,Number(strip[3]),Number(strip[4]),.34);
    else shade(5.51,8.7,-68.28,-59.16,.29);  // the separate wooden hut at Kyoshi
    shade(8,8.73,-depth/2,depth/2,.21);
    for(const row of plan.obstacles) {
      const [x,z,u,d]=row.slice(1).map(Number);
      if(x*side<0) continue;
      g.save();g.translate(Math.abs(x),z);g.scale(u*.55+.45,d*.56+.45);
      const r=g.createRadialGradient(0,0,0,0,0,1);
      r.addColorStop(0,'rgba(22,24,30,.58)');
      r.addColorStop(1,'rgba(22,24,30,0)');
      g.fillStyle=r;g.fillRect(-1,-1,2,2);g.restore();
    }
  });
  m.map.anisotropy=low?2:4;
  const finish=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'ground-slab-v1-'+frame.name;
  m.onBeforeCompile=(shader,renderer)=>{
    finish.call(m,shader,renderer);
    // A dark asphalt crown at Kyoshi, stone squares at Izumi-omiya and the
    // smoother ochre deck with combed edge units at Tadaoka.
    // Keep the local finish in its own GLSL scope. The Suwa material pass also
    // declares a variable named 'broad' above the colour fragment on these slabs.
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    {
      float apron=abs(vStationNormal.y);
      float lip=abs(vMapUv.x)*5.06;
      vec2 st=vStationPos.xz;
      float grit=stationNoise(floor(st*57.))-.5;
      float nearFloor=1.-smoothstep(.018,.054,max(fwidth(st.x),fwidth(st.y)));
      float seam=max(stationJoint(st.x,.49),stationJoint(st.y,.49));
      float grout=stationNoise(floor(st/.49))-.5;
      float blocks=${jointed?'1.':'0.'};
      float surface=(1.+grit*nearFloor*${asphalt?'.31':'.15'}+blocks*(grout*nearFloor*.12-seam*.24));
      float ridge=stationJoint(st.x,.067);
      float coping=1.-smoothstep(.54,.58,lip);
      vec3 stone=vec3(.57,.57,.55)*(1.-stationJoint(st.y,.79)*.3-ridge*.32);
      diffuseColor.rgb=mix(vec3(.174,.157,.136)*(1.-stationJoint(st.y,.95)*.15),
        mix(diffuseColor.rgb*surface,stone,coping),apron);
    `).replace('#include <alphamap_fragment>', '}\n#include <alphamap_fragment>');
  };
  slab.material=m;
}

// Only these slabs have the corresponding kit. Keep the original RNG and the
// same side and transverse position, moving along the slab only when necessary.
// This also covers the different crowds of a stopping and a passing service.
export function standingRoom(ctx:GameContext,frame:Frame,sx:number,span:number) {
  const side=-sx*frame.sign, boxes:number[][]=[];
  for (const row of plans[frame.name].obstacles) {
    const [x,z,w,d]=row.slice(1).map(Number);
    if (side*x>0) boxes.push([Math.abs(x),frame.sign*z,w/2+.385,d/2+.385]);
  }
  const {benches,machines}=platformFurniture(frame,sx);
  for (const z of benches) boxes.push([7.36,z,.67,1.49]);
  for (const z of machines) boxes.push([8,z,.78,.98]);
  for (const p of catenaryPoles(ctx.scene)) {
    const x=(p.lat-frame.lat)*frame.sign;
    if (side*x>0 && Math.abs(p.s-frame.s)<span/2) boxes.push([Math.abs(x),frame.s-p.s,.67,.67]);
  }
  // Leave the mouths of the stair, ramp and waiting room open.
  const entries=frame.name==='忠岡' ? [side>0?-6:10,73.42,90.32] :
    frame.name==='和泉大宮' ? side>0?[85.6]:[79.04,97.45] : [];
  for (const z of entries) boxes.push([7.55,z*frame.sign,1.55,1.21]);
  if (frame.name==='孝子') boxes.push([7,-66*frame.sign,2.51,8]);
  return (x:number,z:number)=>{
    const offset=frame.lat-x;
    const blocked=(q:number)=>boxes.some(([u,v,w,d])=>Math.abs(offset-u)<w && Math.abs(q-v)<d);
    let q=z;
    for (let k=1;blocked(q) && k<=span*4;k++) {
      const candidate=z+(k%2?1:-1)*Math.ceil(k/2)*.5;
      if (Math.abs(candidate)<span/2-2) q=candidate;
    }
    boxes.push([offset,q,.64,.64]);
    return q;
  };
}

// The lamp housings and tubes are already in both GLBs. Reuse the two existing
// station lights at the end of a real bracket, never in a bare part of the platform.
export function groundLighting(scene:THREE.Scene,name:string) {
  const f=groundStation(scene,name);
  if (!f) return;
  const group=scene.getObjectByName('StationPilot_'+name);
  if (!group) return;
  const rows=plans[f.name].bays;
  const pools=rows.map(([x,z])=>({s:f.s-z*f.sign,lat:f.lat+x*f.sign,y:PLATFORM_TOP+.03,w:5.12,r:7.37}));
  const pos=[-1,1].map(side=>{
    const q=name==='孝子'?-62:42;
    const [x,z,y]=rows.filter(r=>Math.sign(r[0])===side)
      .sort((a,b)=>Math.abs(a[1]-q)-Math.abs(b[1]-q))[0];
    return group.localToWorld(new THREE.Vector3(x,y-.08,z));
  });
  return {pools,pos};
}

const readings={忠岡:['TADAOKA','21'],和泉大宮:['IZUMI-ŌMIYA','23'],孝子:['KYŌSHI','42']};

// Physical support, height and setback are baked into the site. Keep the
// neighbouring names and their left/right order from the running route.
export function groundBoards(ctx:GameContext,frame:Frame,station:Station,group:THREE.Group,
  sx:number,prev:string,next:string) {
  const [romaji,number]=readings[frame.name];
  const tex=canvasTex(672,416,(g,w,h)=>{
    g.fillStyle='#f8f6ed';g.fillRect(0,0,w,h);
    g.fillStyle='#232628';g.textAlign='center';g.font='bold 73px '+FONT;
    g.fillText(station.kana||station.name,299,124,457);
    g.font='bold 44px '+FONT;g.fillText(station.name,336,189);
    g.font='bold 35px '+FONT;g.fillText(romaji,336,239);
    g.beginPath();g.arc(601,69,51,0,Math.PI*2);g.fill();
    g.fillStyle='#fff';g.font='bold 25px '+FONT;g.fillText('NK',601,59);
    g.font='bold 47px '+FONT;g.fillText(number,601,101);
    g.fillStyle='#4f555b';g.fillRect(0,263,w,112);
    g.fillStyle='#295a98';g.fillRect(0,375,w,41);
    g.fillStyle='#fff';g.font='bold 46px '+FONT;
    const [left,right]=sx>0?[prev,next]:[next,prev];
    g.textAlign='left';g.fillText('← '+left,15,334,308);
    g.textAlign='right';g.fillText(right+' →',w-15,334,308);
  });
  const mat=new THREE.MeshLambertMaterial({map:tex,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.05});
  for(const [side,z,x,y,w,h] of plans[frame.name].boards) {
    if(side!==-sx*frame.sign)continue;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    board.name='StationName_'+station.name;
    board.position.set(sx*(frame.lat-x),y,z*frame.sign);
    board.rotation.y=sx*Math.PI/2;
    board.userData.boardingReference=true; // GLB legs and the backing are in the collision manifest.
    group.add(board);
  }
  onLight(ctx,f=>{mat.emissiveIntensity=.05+f*.75;});
}

export function installGroundStations(ctx:GameContext) {
  const kit=loaded.get(ctx.scene);
  if (!kit) return;
  for (const f of kit.frames) {
    const plan=plans[f.name];
    mountStationKit(ctx,kit,f,plan,(group,mat)=>{
      // Keep crowns out of the paved landings. Reuse the game's existing verge
      // index and give the Tadaoka parcel builder these same world-space boxes.
      const point=(x:number,z:number)=>group.localToWorld(new THREE.Vector3(x,0,z));
      for (const [a,b,u,v] of plan.courts) {
        const w=b-a, d=v-u, x=(a+b)/2, z=(u+v)/2;
        const c=point(x,z), edge=point(x+1,z);
        f.courts.push({x:c.x,z:c.z,nx:edge.x-c.x,nz:edge.z-c.z,rw:w/2,rl:d/2});
        reserveParking(ctx,d>=w ? [point(x,u),point(x,v)] : [point(a,z),point(b,z)],Math.min(w,d));
      }
      const pieces:THREE.Matrix4[]=[];
      const [id,authorX]=plan.strips[0];
      const part=kit.root.getObjectByName('Shell_'+id) as THREE.Mesh;
      const geo=part.geometry.clone().translate(-Number(authorX),0,0);
      for (const row of plan.strips) {
        const [side,from,to,centre,half,r]=row.slice(2).map(Number);
        const poles=catenaryPoles(ctx.scene)
          .filter(p=>Math.abs((p.lat-f.lat)*f.sign-side*centre)<half)
          .map(p=>(f.s-p.s)*f.sign).filter(z=>z+r>from && z-r<to).sort((a,b)=>a-b);
        let edge=from;
        for (const z of [...poles,to+r]) {
          // Rotate the west-facing sloped profile through 180 degrees. Positive determinant.
          if (z-r>edge) pieces.push(new THREE.Matrix4().makeScale(side,1,side*(z-r-edge))
            .setPosition(side*centre,0,(edge+z-r)/2));
          edge=z+r;
        }
      }
      const strip=new THREE.InstancedMesh(geo,mat,pieces.length);
      pieces.forEach((m,i)=>strip.setMatrixAt(i,m));
      strip.name='Shell_'+id;
      group.add(strip);
    });
  }
}
