import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { getTerrain } from '../terrain';
import { isMountain } from '../mountain-terrain';
import { readFieldGlb } from './hamadera';

type Piece='Tree'|'Spire'|'Bush'|'Sill'|'Ashlar'|'Large'|'Small'|'Fir'|'Oak'|'Kyoshi'|'Hut'|'Hall'|'Kudo'|'Eave'|'Corbel'|'Pad';
type Batch={id:Piece; poses:THREE.Matrix4[]};
const valleys=new WeakMap<THREE.Scene,{parts:Map<string,THREE.Mesh>;batches:Map<string,Batch>;low:boolean}>();

// Only the registered mountain route. A failed download leaves the original
// terrain, fixtures and deterministic vegetation builder available.
export async function loadKoya(ctx:GameContext,low:boolean) {
  if(ctx.route.theme!=='mountain')return;
  try {
    const roots=await Promise.all([
      readFieldGlb(low?new URL('./koya-lite.glb.gz',import.meta.url):new URL('./koya.glb.gz',import.meta.url)),
      readFieldGlb(low?new URL('./south-lite.glb.gz',import.meta.url):new URL('./south.glb.gz',import.meta.url)),
      readFieldGlb(low?new URL('./kyoshi-lite.glb.gz',import.meta.url):new URL('./kyoshi.glb.gz',import.meta.url)),
    ]);
    const parts=new Map<string,THREE.Mesh>();
    const surfaces=new Set<THREE.MeshStandardMaterial>();
    for(const group of roots)group.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||!/^\w+_(Tree|Spire|Bush|Sill|Ashlar|Large|Small|Fir|Oak|Kyoshi|Hut|Hall|Kudo|Eave|Corbel|Pad)$/.test(o.name))return;
      parts.set(o.name,o);
      surfaces.add(o.material);
      if(low)o.material.normalMap=null;
    });
    ctx.events.on('frame',()=>{
      for(const m of surfaces)m.roughness=ctx.envState.weather==='rain'?.62:.85;
    });
    valleys.set(ctx.scene,{parts,batches:new Map(),low});
  } catch(e) {console.warn('高野線の既存景観を使用します',e);}
}

export function koyaAtlas(ctx:GameContext){
  return (valleys.get(ctx.scene)?.parts.get('Shell_Ashlar')?.material as THREE.MeshStandardMaterial|undefined)?.map;
}

export function koyaPiece(ctx:GameContext,id:Piece,s:number,x:number,y:number,z:number,
                          yaw:number,sx=1,sy=1,sz=1,pitch=0){
  const state=valleys.get(ctx.scene);
  if(!state?.parts.has('Shell_'+id))return false;
  const key=id+Math.floor(s/(mid(id)?175:isTree(id)?105:280));
  let batch=state.batches.get(key);
  if(!batch)state.batches.set(key,batch={id,poses:[]});
  const m=new THREE.Matrix4().makeRotationY(yaw);
  if(pitch)m.multiply(new THREE.Matrix4().makeRotationX(pitch));
  batch.poses.push(m.scale(new THREE.Vector3(sx,sy,sz)).setPosition(x,y,z));
  return true;
}

const mid=(id:Piece)=>id==='Fir'||id==='Oak';
const isTree=(id:Piece)=>mid(id)||id==='Tree'||id==='Spire'||id==='Bush';
// Mast locations are already resolved by the wire builder. Do not move poles
// or wire anchor points, including those just off either end of the deck.
export function finishKoya(ctx:GameContext,poles:readonly {s:number;lat:number}[]){
  const state=valleys.get(ctx.scene);
  if(!state)return;
  const terrain=getTerrain(ctx);
  if(isMountain(terrain))for(const {s,lat} of poles){
    const p=ctx.track.at(s,lat,0),yaw=-ctx.track.trackAt(s).phi;
    if(terrain.structureAt(s)?.kind==='bridge'&&Math.abs(lat)>2.7){
      koyaPiece(ctx,'Corbel',s,p.x,p.y,p.z,yaw+(lat<0?Math.PI:0),Math.abs(lat)-2.31);
    } else if(terrain.bridgeW(s)>0){
      const dh=Math.max(0,p.y-terrain.groundY(s));
      const distance=Math.abs(lat)-2.5;
      const foot=dh<.08?-dh-.05:-.27-dh*Math.min(1,distance/(1.6*dh+.5));
      const top=p.y+foot-.127;
      const ground=terrain.sample(s,lat);
      if(top>ground+.02)koyaPiece(ctx,'Pad',s,p.x,top,p.z,yaw,1,top-ground+.72);
    }
  }
  for(const {id,poses} of state.batches.values())for(const fine of [false,true]){
    const part=state.parts.get((fine?'Detail_':'Shell_')+id);
    if(!part)continue;
    const mesh=new THREE.InstancedMesh(part.geometry,part.material,poses.length);
    mesh.name='Koya_'+part.name;
    poses.forEach((m,i)=>{
      mesh.setMatrixAt(i,m);
      if(isTree(id)){
        const d=.5+.5*Math.sin(m.elements[12]*.07+m.elements[14]*.14);
        mesh.setColorAt(i,new THREE.Color(.76+.48*d,.81+.31*d,.86+.16*d));
      }
    });
    mesh.receiveShadow=!state.low;
    mesh.castShadow=!state.low&&!fine&&!isTree(id);
    mesh.computeBoundingSphere();
    const {center,radius}=mesh.boundingSphere!;
    const distance=mid(id)?(state.low?394:630):isTree(id)?(fine?64:id==='Bush'?140:355):(fine?104:860);
    ctx.events.on('frame',()=>{
      mesh.visible=ctx.camera.position.distanceTo(center)<radius+distance+(mesh.visible?14:0);
    });
    ctx.scene.add(mesh);
  }
  state.batches.clear();
}
