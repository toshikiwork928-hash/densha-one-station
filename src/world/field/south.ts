import { landscapeGroup, plantBeds } from './vegetation';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cullByDistance } from '../cull';
import { estuaryWater } from './ishizu-shore';
import { southName, litConcourse, passExtent, releaseExtent } from './south-scope';
import * as THREE from 'three';
import { readFieldGlb } from './hamadera';
import type { PreparedModel } from '../assets';
import type { GameContext } from '../../core/context';

type Part='Bore'|'MeshWall'|'ParkingPier'|'Mouth'|'RinkuBoard'|'Warren'|'Sakura'|'SakuraB'|'Levee'|'LocalBridge'|'Kyoshi'|'Yard'|'Hedge'|'Rinku'|'Ticket'|'Industrial'|'Bank'|'Brick'|'Ashlar'|'Shoe'|'Quay'|'Spire'|'Node'|'Walk'|'Bush'|'Rib'|'Home0'|'Home1'|'Home2'|'Tree'|'Pier'|'Joint'|'Red'|'Blue';
const regions=new WeakMap<THREE.Scene,Map<string,THREE.Mesh>>();
export function releaseStation(ctx:GameContext,name:string){
  return regions.has(ctx.scene) && (litConcourse(ctx.route,name)||['孝子','和歌山大学前','紀ノ川','和歌山市','和歌山港'].includes(name));
}
export function allSouth(ctx:GameContext){
  return ctx.route.stations.every(s=>southName(s.name));
}
// Same GLB transport, atlas and shell/detail cutoffs as Hamadera.
// Prototype positions are relative to the platform (or the bridge node).
export async function loadSouth(ctx:GameContext,low:boolean) {
  const valley=ctx.route.id==='sakuragaoka';
  if(!valley&&!releaseExtent(ctx.route))return;
  try {
    const asset=low ? new URL('./south-lite.glb.gz',import.meta.url)
                    : new URL('./south.glb.gz',import.meta.url);
    const [root,arch]=await Promise.all([readFieldGlb(asset),passExtent(ctx.route)
      ? readFieldGlb(low?new URL('./kyoshi-lite.glb.gz',import.meta.url):new URL('./kyoshi.glb.gz',import.meta.url))
          .catch(err=>console.warn('孝子の坑口は既存形状を使用します',err))
      : undefined]);
    const parts=new Map<string,THREE.Mesh>();
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      parts.set(o.name,o);
    });
    if(ctx.route.airportBridge){
      const airport=await readFieldGlb(low?new URL('./kix-lite.glb.gz',import.meta.url):new URL('./kix.glb.gz',import.meta.url))
        .catch(err=>console.warn('関空の土木部材は代替形状を使用',err));
      airport?.traverse(o=>{if(o instanceof THREE.Mesh)parts.set(o.name,o)});
    }
    if(valley||ctx.route.stations.some(s=>s.name==='羽倉崎')){
      const edges=await Promise.all([
        readFieldGlb(low?new URL('./south-edge-lite.glb.gz',import.meta.url):new URL('./south-edge.glb.gz',import.meta.url)),
        valley?readFieldGlb(low?new URL('./sakura-lite.glb.gz',import.meta.url):new URL('./sakura.glb.gz',import.meta.url)):
        readFieldGlb(low?new URL('./senshu-bank-lite.glb.gz',import.meta.url):new URL('./senshu-bank.glb.gz',import.meta.url))
      ]);
      for(const edge of edges)edge.traverse(o=>{if(o instanceof THREE.Mesh)parts.set(o.name,o)});
    }
    for(const id of ['Pier','Tree','Bush','Spire','Office','Joint','Red','Blue'])
      if(!parts.has('Shell_'+id))throw Error(id);
    let flowers:THREE.MeshStandardMaterial|undefined, painted:THREE.MeshStandardMaterial|undefined;
    if(valley){
      // Blender 4.3 exports the clip socket as BLEND. Only the two cultivars
      // need a cutout pass. Keep civil structures opaque and front sided.
      const base=parts.get('Shell_Sakura')!.material as THREE.MeshStandardMaterial;
      base.transparent=false;
      base.depthWrite=true;
      flowers=base.clone();
      flowers.alphaTest=.33;
      flowers.side=THREE.DoubleSide;
      painted=base.clone();
      for(const [name,o] of parts){
        if(name.includes('_Sakura'))o.material=flowers;
        if(name.endsWith('_Warren'))o.material=painted;
      }
    }
    const materials=new Set([...parts.values()].map(o=>o.material as THREE.MeshStandardMaterial));
    const night={value:0};
    for(const m of materials) {
      if(m.map) m.map.anisotropy=Math.min(low?2:4,ctx.renderer.capabilities.getMaxAnisotropy());
      if(low) m.normalMap=null;
      if(m===flowers||m===painted)m.customProgramCacheKey=()=>m===flowers?'sakura-petals':'sakura-steel';
      m.onBeforeCompile=shader=>{
        // Diffuse transmission through thin petals and sky reflection from
        // wet steel. Never move the beam when looking back from the far bank.
        if(m===flowers||m===painted){
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',(m===flowers?
            'if(vMapUv.y>.75 && vMapUv.x<.75) outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.32,1.48,1.42),.53*(1.-dusk));':
            'outgoingLight+=dusk*diffuseColor.rgb*vec3(.042,.062,.09);')+'\n#include <opaque_fragment>');
        }
        shader.uniforms.dusk=night;
        shader.fragmentShader='uniform float dusk;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          // Atlas cell 7 is curtained glass. Preserve the sash silhouette.
          #ifdef USE_MAP
            if(vMapUv.x>.75 && vMapUv.y>.5 && vMapUv.y<.75)
              totalEmissiveRadiance += vec3(.82,.50,.21)*dusk*smoothstep(.08,.46,diffuseColor.g);
          #endif
        `);
      };
    }
    ctx.events.on('frame',()=>{
      night.value=ctx.light.night;

      for(const m of materials)m.roughness=ctx.envState.weather==='rain'?.58:.79;
    });
    arch?.traverse(o=>{
      if(o instanceof THREE.Mesh){
        if(low)o.material.normalMap=null;
        parts.set(o.name,o);
      }
    });
    regions.set(ctx.scene,parts);
  } catch(e) {
    console.warn('南部の駅設備・橋梁は標準形状を使用します',e);
  }
}

export function southFixtures(ctx:GameContext,parent:THREE.Object3D,station?:string,shaftWidth=1) {
  const parts=!station||releaseStation(ctx,station)?regions.get(ctx.scene):undefined;
  const poses=new Map<Part,THREE.Matrix4[]>();
  function place(id:Part,x:number,y:number,z:number,angle:number,height=1,pitch=0){
    if(!parts?.has('Shell_'+id))return false;
    if(!poses.has(id))poses.set(id,[]);
    const pose=new THREE.Matrix4().makeRotationY(angle);
    if(pitch)pose.multiply(new THREE.Matrix4().makeRotationX(pitch));
    poses.get(id)!.push(pose.scale(id==='Walk'||id==='Bank'?new THREE.Vector3(height,1,1):id.startsWith('Sakura')||id==='Bush'||id==='Tree'||id==='Spire'?new THREE.Vector3().setScalar(height):new THREE.Vector3(id==='Ashlar'||id==='Shoe'?shaftWidth:1,height,1)).setPosition(x,y,z));
    return true;
  }
  function yard(hedge:boolean,x:number,y:number,z:number,angle:number,w:number,d:number){
    const key=hedge?'Hedge':'Yard';
    if(!poses.has(key))poses.set(key,[]);
    poses.get(key)!.push(new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(w/8,1,d/2.5)).setPosition(x,y,z));
  }
  function factory(parent:THREE.Matrix4,w:number,d:number,h:number){
    if(!parts?.has('Shell_Industrial'))return false;
    if(!poses.has('Industrial'))poses.set('Industrial',[]);
    poses.get('Industrial')!.push(parent.clone().scale(new THREE.Vector3(w/8,h/7.5,d/8)));
    return true;
  }
  function home(id:0|1|2,parent:THREE.Matrix4,w:number,d:number){
    const key:Part=`Home${id}`;
    if(!parts?.has('Shell_'+key))return false;
    // Both LODs fit the existing lot including the doorway, roof and pipework.
    const m=parent.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));
    m.scale(new THREE.Vector3(d/9.2,.96,w/8));
    m.multiply(new THREE.Matrix4().makeTranslation(-.585,0,0));
    if(!poses.has(key))poses.set(key,[]);
    poses.get(key)!.push(m);
    return true;
  }
  function build(){
    if(!parts)return;
    for(const [id,group] of poses){
      if(id==='Yard'||id==='Hedge')plantBeds(ctx,parent,id,group);
      if(landscapeGroup(ctx,parent,id,group,parts.get('Shell_'+id)))poses.delete(id);
    }
    for(const [id,group] of poses)for(const fine of [false,true]){
      const prototype=parts.get((fine?'Detail_':'Shell_')+id);
      if(!prototype)continue;
      const o=new THREE.InstancedMesh(prototype.geometry,prototype.material,group.length);
      o.name='South_'+prototype.name;
      if(id==='Quay'||id==='Rib'){
        const mat=(prototype.material as THREE.MeshStandardMaterial).clone();
        mat.onBeforeCompile=(s)=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.25;')};
        o.material=mat;
      }
      if(id==='Pier'||id==='Red'||id==='Blue'){
        o.userData.stationFixture=fine?'detail':id;
      }
      group.forEach((m,i)=>o.setMatrixAt(i,m));
      o.receiveShadow=parts.has('Detail_Pier');
      o.castShadow=o.receiveShadow&&!fine;
      parent.add(o);
      o.computeBoundingSphere();
      o.updateWorldMatrix(true,false);
      const {center,radius}=o.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
      ctx.events.on('frame',()=>{
        o.visible=ctx.camera.position.distanceTo(center)-radius<(fine?112:800)+(o.visible?14:0);
      });
    }
  }
  return {place,home,yard,factory,build};
}

// Keep UV and ray-baked vertex colours in a single batch. The shrub prototype
// replaces individual branches beyond scenery-batch's existing LOD threshold.
export function southLandscape(ctx:GameContext,grove=false,coast=false) {
  if(ctx.route.id!=='sakuragaoka'&&!allSouth(ctx)&&!grove)return;
  const parts=regions.get(ctx.scene);
  if(!parts)return;
  function model(id:string,tree=false):PreparedModel {
    const mesh=parts!.get('Shell_'+id)!;
    const shell=mesh.geometry as THREE.BufferGeometry;
    const tips=tree&&parts!.get('Detail_'+id);
    // Match the Ishizu garden batch. Restrict the additional leaf geometry
    // to near views on the Kyoshi pass, keep the far crown in the same atlas.
    const detailed=tips && !coast && (ctx.route.id==='sakuragaoka'||ctx.route.stations.some(st=>st.name==='孝子'));
    const geo=detailed ? mergeGeometries([shell,tips.geometry]) : shell;
    const map=(mesh.material as THREE.MeshStandardMaterial).map!;
    geo.computeBoundingBox();
    const size=geo.boundingBox!.getSize(new THREE.Vector3());
    if(detailed){
      const b=geo.boundingBox!;
      size.set(2*Math.max(-b.min.x,b.max.x),b.max.y,2*Math.max(-b.min.z,b.max.z));
    }
    const lod=tree?(parts!.get('Shell_Low')!.geometry as THREE.BufferGeometry).clone()
      .scale(size.x/1.44,size.y/2.125,size.z/1.47):undefined;
    return {size,flat:null,textured:[{key:'south',map,geo,lod}]};
  }
  const city=[model('Office')];
  return {city,far:city,mid:city,trees:[model('Tree',true),model('Spire',true)],bushes:[model('Bush')]};
}

export function southAtlas(ctx:GameContext){
  return (regions.get(ctx.scene)?.get('Shell_Home0')?.material as THREE.MeshStandardMaterial|undefined)?.map;
}

// The railway-facing bank of the pond at Tannowa. Follow the existing
// polygon chords in both directions. The toe is buried inside the water,
// the soil lip overlaps dry ground to hide the original water edge.
export function tannowaPond(ctx:GameContext,points:number[],out:number[],dryY:(s:number)=>number){
  const parts=regions.get(ctx.scene);
  if(!parts?.has('Shell_North')||!out.length)return false;
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  surface.computeVertexNormals();
  const water=new THREE.MeshPhongMaterial({color:0x637d88,specular:0x34413f,shininess:18,side:THREE.DoubleSide});
  const pond=new THREE.Mesh(surface,water);
  pond.name='Tannowa-Pond';pond.userData.noShadow=true;
  const root=new THREE.Object3D();
  root.position.copy(ctx.track.at(points[0],points[1],0));root.updateMatrixWorld(true);
  root.userData.pondMaterial=water;
  water.defines={...water.defines,TANNOWA_POND:1};
  estuaryWater(ctx,root,48);
  ctx.scene.add(pond);cullByDistance(ctx,pond,900);
  const poly:[number,number][]=[];
  for(let j=0;j<points.length;j+=2)poly.push([points[j],points[j+1]]);
  // Clockwise/anticlockwise is preserved on the reverse service.
  for(const layer of ['Shell','Detail']){
    const prototype=parts.get(layer+'_North');
    if(!prototype)continue;
    const pieces:THREE.BufferGeometry[]=[];
    poly.forEach(([s,l],i)=>{
      const [q,b]=poly[(i+1)%poly.length];
      if(Math.min(Math.abs(l),Math.abs(b))>46)return;
      const length=Math.hypot(q-s,b-l),n=Math.max(1,Math.round(length/8));
      const ds=(q-s)/length,dl=(b-l)/length;
      for(let j=0;j<n;j++){
        const g=prototype.geometry.clone(),v=g.getAttribute('position');
        for(let k=0;k<v.count;k++){
          const along=(j+(v.getX(k)-6)/8)*length/n;
          const inset=(6.65+v.getZ(k))*.55-.41;
          const a=s+along*ds-inset*dl,c=l+along*dl+inset*ds;
          const p=ctx.track.at(a,c,0);
          v.setXYZ(k,p.x,dryY(a)+.47+(v.getY(k)+9)*.79,p.z);
        }
        g.computeVertexNormals();pieces.push(g);
      }
    });
    if(!pieces.length)continue;
    const bank=new THREE.InstancedMesh(mergeGeometries(pieces),prototype.material,1);
    bank.name='South_'+layer+'_Pond';
    ctx.scene.add(bank);cullByDistance(ctx,bank,layer==='Shell'?540:110);
  }
  return true;
}
