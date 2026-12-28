import { registerForest } from './vegetation';
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { getTerrain } from '../terrain';
import { isMountain } from '../mountain-terrain';
import { readFieldGlb } from './hamadera';

type Piece='Tree'|'Spire'|'Bush'|'Sill'|'Ashlar'|'Large'|'Small'|'Fir'|'Oak'|'Kyoshi'|'Hut'|'Hall'|'Kudo'|'Eave'|'Corbel'|'Pad'|'Cable'|'Home0'|'Home1'|'Home2';
type Batch={id:Piece; poses:THREE.Matrix4[]};
const valleys=new WeakMap<THREE.Scene,{parts:Map<string,THREE.Mesh>;batches:Map<string,Batch>;low:boolean}>();

// Reuse the original Blender kit on every line. Only the mountain line needs
// bridge, house and tunnel meshes from the other two archives.
export async function loadKoya(ctx:GameContext,low:boolean) {
  const mountain=ctx.route.theme==='mountain';
  try {
    const loader=new THREE.TextureLoader();
    const [local,south,portal,fir,oak]=await Promise.all([
      readFieldGlb(low?new URL('./koya-lite.glb.gz',import.meta.url):new URL('./koya.glb.gz',import.meta.url)),
      mountain?readFieldGlb(low?new URL('./south-lite.glb.gz',import.meta.url):new URL('./south.glb.gz',import.meta.url)):undefined,
      mountain?readFieldGlb(low?new URL('./kyoshi-lite.glb.gz',import.meta.url):new URL('./kyoshi.glb.gz',import.meta.url)):undefined,
      loader.loadAsync(new URL('./koya-fir.webp',import.meta.url).href),
      loader.loadAsync(new URL('./koya-oak.webp',import.meta.url).href),
    ]);
    const parts=new Map<string,THREE.Mesh>();
    const surfaces=new Set<THREE.MeshStandardMaterial>();
    for(const group of [south,portal,local])group?.traverse(o=>{
      if(!(o instanceof THREE.Mesh)||!/^\w+_(Tree|Spire|Bush|Sill|Ashlar|Large|Small|Fir|Oak|Kyoshi|Hut|Hall|Kudo|Eave|Corbel|Pad|Cable|Needle|Leaves|Home[012])$/.test(o.name))return;
      if(group===south&&!/_(Ashlar|Home[012])$/.test(o.name))return;
      if(!mountain&&!/^Shell_(Tree|Spire|Bush|Fir|Oak|Needle|Leaves)$/.test(o.name))return;
      parts.set(o.name,o);
      surfaces.add(o.material);
      if(low)o.material.normalMap=null;
    });
    // Static cutouts write depth. Light each fan as a crown rather than
    // a crease along the intersecting planes, including the reverse face.
    for(const map of [fir,oak]){
      map.flipY=false;
      map.colorSpace=THREE.SRGBColorSpace;
      const leaf=new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.34,vertexColors:true});
      leaf.onBeforeCompile=program=>{
        program.fragmentShader=program.fragmentShader.replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal=normalize(normal*.26+mat3(viewMatrix)*vec3(.0,1.,.0));');
      };
      for(const id of map===fir?['Fir','Needle']:['Oak','Leaves','Bush']){
        const mesh=parts.get('Shell_'+id)!;
        mesh.material=leaf;
        if(low&&!['Fir','Oak'].includes(id))mesh.geometry.setDrawRange(0,id==='Needle'?24:18);
      }
    }
    ctx.events.on('frame',()=>{
      for(const m of surfaces)m.roughness=ctx.envState.weather==='rain'?.62:.85;
    });
    registerForest(ctx.scene,parts,low);
    if(mountain)valleys.set(ctx.scene,{parts,batches:new Map(),low});
  } catch(e) {console.warn('既存の植生と景観を使用します',e);}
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

// The same parcel coordinate system and roof fit as the southern Hamadera kit.
export function koyaHomes(ctx:GameContext,s:number,parent:THREE.Matrix4,w:number,d:number){
  const state=valleys.get(ctx.scene);
  if(!state||![0,1,2].every(i=>state.parts.has('Shell_Home'+i)))return false;
  const count=Math.max(1,Math.floor(w/7.1)),span=w/count;
  for(let i=0;i<count;i++){
    const id:Piece=(['Home0','Home1','Home2'] as const)[(Math.floor(s)+i)%3];
    const m=parent.clone().multiply(new THREE.Matrix4().makeTranslation((i+.5-count/2)*span,0,0));
    m.multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));
    m.scale(new THREE.Vector3(Math.min(d,9)/9.2,.96,Math.min(8,span-.45)/8));
    m.multiply(new THREE.Matrix4().makeTranslation(-.585,0,0));
    const key=id+Math.floor(s/280);
    if(!state.batches.has(key))state.batches.set(key,{id,poses:[]});
    state.batches.get(key)!.poses.push(m);
  }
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
    const crown=fine&&(id==='Spire'||id==='Tree');
    const part=state.parts.get(crown?(id==='Spire'?'Shell_Needle':'Shell_Leaves'):(fine?'Detail_':'Shell_')+id);
    if(!part)continue;
    const mesh=new THREE.InstancedMesh(part.geometry,part.material,poses.length);
    mesh.name='Koya_'+part.name;
    if (!fine && (id === 'Hut' || id === 'Kudo')) mesh.userData.platformObstacle = true;
    poses.forEach((m,i)=>{
      mesh.setMatrixAt(i,m);
      if(isTree(id)){
        const d=.5+.5*Math.sin(m.elements[12]*.07+m.elements[14]*.14);
        mesh.setColorAt(i,new THREE.Color(.76+.48*d,.81+.31*d,.86+.16*d));
      }
    });
    mesh.receiveShadow=!state.low&&!isTree(id);
    mesh.castShadow=!state.low&&!fine&&!isTree(id);
    mesh.computeBoundingSphere();
    const {center,radius}=mesh.boundingSphere!;
    const distance=mid(id)?(state.low?394:630):isTree(id)?(fine&&!crown?64:id==='Bush'?140:355):(fine?104:860);
    ctx.events.on('frame',()=>{
      mesh.visible=ctx.camera.position.distanceTo(center)<radius+distance+(mesh.visible?14:0);
    });
    ctx.scene.add(mesh);
  }
  state.batches.clear();
}
