import { loadGroundStations } from './ground-stations';
import { loadStationPilot } from './station-pilot';
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { mountField, readFieldGlb } from './hamadera';

const kits=new WeakMap<GameContext,{catalog:THREE.Group;low:boolean}>();
const keys=['IshizuWest','IshizuEast','SuwaWest','SuwaEast'];

export async function loadEntries(ctx:GameContext,low:boolean){
  await Promise.all([loadStationPilot(ctx,low), loadGroundStations(ctx,low), loadOriginalEntries(ctx,low)]);
}

async function loadOriginalEntries(ctx:GameContext,low:boolean){
  if(ctx.route.id!=='sakuragaoka'&&!ctx.route.coastalLandmarks?.some(o=>o.label==='石津川橋梁'&&o.length===90))return;
  try {
    const catalog=await readFieldGlb(low?new URL('./station-entries-lite.glb.gz',import.meta.url)
                                     :new URL('./station-entries.glb.gz',import.meta.url));
    if(!keys.every(s=>catalog.getObjectByName('Shell_'+s)&&catalog.getObjectByName('Shell_Court'+s)))throw Error('incomplete station kit');
    if(![0,1].every(i=>catalog.getObjectByName('Shell_Verge'+i)))throw Error('incomplete verge kit');
    kits.set(ctx,{catalog,low});
  }catch(e){console.warn('石津川と諏訪ノ森は従来の入口を使用します',e);}
}

export function mountEntry(ctx:GameContext,station:string,grp:THREE.Group,sx:number,ground:number,z:number) {
  const kit=kits.get(ctx);
  const high=station==='石津川'&&ground<0;
  if(!kit || (!high&&!(station==='諏訪ノ森'&&ground===0)))return;
  const names=ctx.route.stations.map(s=>s.name);
  if(!names.includes('石津川')||!names.includes('諏訪ノ森'))return;
  const east=names.indexOf('石津川')<names.indexOf('諏訪ノ森');
  const i=(high?0:2)+(east?1:0);
  const root=new THREE.Group();
  root.name='FieldEntry_'+keys[i];
  const setback=i === 0 ? .94 : 0; // same as the west entrance in build.py
  const center=[0,-2.58,4.62,0][i]; // glTF maps Blender Y to -Z
  const mesh=kit.catalog.getObjectByName('Shell_'+keys[i]) as THREE.Mesh;
  const mat=(mesh.material as THREE.MeshStandardMaterial).clone();
  for(const prefix of ['Shell_','Detail_']){
    const part=kit.catalog.getObjectByName(prefix+keys[i])?.clone() as THREE.Mesh|undefined;
    if(!part)continue;
    part.material=mat;
    part.position.x-=20*i;
    root.add(part);
  }
  root.position.copy(grp.localToWorld(new THREE.Vector3(-17.2*sx,ground,z)));
  root.quaternion.copy(grp.quaternion);
  root.scale.x=sx;
  root.updateMatrixWorld(true);
  mountField(ctx,root,kit.low,false);
  const forecourt=new THREE.Group();
  forecourt.name='StationCourt_'+keys[i];
  forecourt.position.copy(root.position);
  forecourt.quaternion.copy(root.quaternion);
  forecourt.scale.copy(root.scale);
  const stone=mat.clone();
  for(const prefix of ['Shell_Court','Detail_Court']){
    const part=kit.catalog.getObjectByName(prefix+keys[i])?.clone() as THREE.Mesh|undefined;
    if(!part)continue;
    part.material=stone;
    part.position.x-=i===3 ? 220 : 100+32*i;
    forecourt.add(part);
  }
  forecourt.updateMatrixWorld(true);
  mountField(ctx,forecourt,kit.low,false);
  stone.metalness=0;
  entryLight(ctx,mat,new THREE.Vector3(20*i+1.3+setback,2.96,center));
  // Eastern Suwa has a projecting canopy. Its sign sits on the fascia
  // instead of disappearing behind it when viewed from pavement level.
  return {center:z+center,high,setback,westLoop:i===0,fascia:i===3};
}

// A replacement for an existing accepted footing. Keep the wire mesh,
// posts, crossing and track reservations, and place no additional fence.
export function stationVerge(ctx:GameContext) {
  const kit=kits.get(ctx);
  const a=ctx.route.stations.find(st=>st.name==='諏訪ノ森'||st.name==='桜ヶ丘')?.platform;
  const b=ctx.route.stations.find(st=>st.name==='石津川'||st.name==='みなと川')?.platform;
  if(!kit||!a||!b)return;
  const start=Math.min(a.to,b.to), end=Math.max(a.from,b.from);
  const batches=new Map<number,THREE.Matrix4[]>();
  return {
    place(s:number,side:number,matrix:THREE.Matrix4){
      if(s<start+3 || s>end-3)return false;
      const variant=(Math.floor(s/6)+(side===1?1:0))%2;
      const id=2*Math.floor((s-start)/120)+variant;
      if(!batches.has(id))batches.set(id,[]);
      batches.get(id)!.push(matrix.clone());
      return true;
    },
    finish(){
      for(const [id,poses] of batches){
        const variant=id%2;
        const root=new THREE.Group();
        root.name='FieldFenceBase_'+id;
        for(const layer of ['Shell_','Detail_']){
          const mesh=kit.catalog.getObjectByName(layer+'Verge'+variant) as THREE.Mesh|undefined;
          if(!mesh)continue;
          const geo=mesh.geometry.clone().translate(-230-10*variant,0,0);
          const mat=(mesh.material as THREE.MeshStandardMaterial).clone();
          const batch=new THREE.InstancedMesh(geo,mat,poses.length);
          batch.name=mesh.name;
          poses.forEach((pose,i)=>batch.setMatrixAt(i,pose));
          root.add(batch);
        }
        mountField(ctx,root,kit.low,false);
      }
    }
  };
}

function entryLight(ctx:GameContext,mat:THREE.MeshStandardMaterial,position:THREE.Vector3,paired=false){
  mat.metalness=.035;
  const night={value:0}, lamp={value:position};
  ctx.events.on('frame',()=>{night.value=ctx.light.night*(1-ctx.light.tunnel);});
  mat.customProgramCacheKey=()=> paired?'entry-light-pair-v1':'entry-light-v1';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{entryNight:night,lamp});
    shader.vertexShader='varying vec3 entryPosition;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nentryPosition=position;');
    shader.fragmentShader='uniform float entryNight; uniform vec3 lamp; varying vec3 entryPosition;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec3 delta=entryPosition-lamp;
        ${paired?'delta.x=abs(delta.x)-7.1;':''}
        vec3 d=delta*vec3(.8,1.,.59);
        float light=.46/(1.+dot(d,d));
        #ifdef USE_MAP
          if(vMapUv.x>.5 && vMapUv.x<.75 && vMapUv.y<.25)light+=1.12;
        #endif
        totalEmissiveRadiance+=entryNight*(vec3(.018,.022,.034)+vec3(1.,.91,.73)*light)*diffuseColor.rgb;`);
  };
}

// Keep the hall in the original 17 x 35 m parcel. Rotate the two unequal
// entrances together so that the gutter stays on the physical west side.
export function mountMinato(ctx:GameContext,group:THREE.Group,ground:number,width:number) {
  const kit=kits.get(ctx);
  const stops=ctx.route.stations.map(s=>s.name), i=stops.indexOf('湊');
  const sign=stops[i-1]==='石津川'&&stops[i+1]==='堺'?1:
             stops[i-1]==='堺'&&stops[i+1]==='石津川'?-1:0;
  const shell=kit?.catalog.getObjectByName('Shell_Minato') as THREE.Mesh|undefined;
  if(!kit||!shell||!sign||Math.abs(width-17)>.001)return;
  const root=new THREE.Group();
  root.name='Minato_2021';
  const mat=(shell.material as THREE.MeshStandardMaterial).clone();
  for(const node of [shell,kit.catalog.getObjectByName('Detail_Minato')]){
    if(!node)continue;
    const part=node.clone() as THREE.Mesh;
    part.position.x-=275;
    part.material=mat;
    root.add(part);
  }
  root.position.copy(group.localToWorld(new THREE.Vector3(2,ground,0)));
  root.quaternion.copy(group.quaternion);
  if(sign<0)root.rotateY(Math.PI);
  root.updateMatrixWorld(true);
  mountField(ctx,root,kit.low,false);
  entryLight(ctx,mat,new THREE.Vector3(275,3.31,-7.4),true);
  return {signZ:-7.4*sign};
}

export function railKit(ctx:GameContext){
  const kit=kits.get(ctx);
  if(kit && ['RailEdge','RailRoof','RailWall'].every(k=>kit.catalog.getObjectByName('Shell_'+k)))return kit;
}
