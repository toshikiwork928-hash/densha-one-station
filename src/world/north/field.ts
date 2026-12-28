import { loadOsakaSouth, registerOsakaSouth } from './osaka-south';
import { terminalSection, loadTerminal, bindTerminal, type TerminalPart } from './namba';
import { NAMBA_WEST_EAVE } from '../../route/namba-sites';
import { landscapeGroup, plantBeds, broadleafMaterial } from '../field/vegetation';
import {senshuBanks} from '../field/senshu-banks';
import {platformClearance} from '../platform-clearance';
import {stationFootMesh,type StationFoot} from '../station-finish';
import {PLATFORM_TOP} from '../platform-level';
import {cullByDistance} from '../cull';
import * as THREE from 'three';
import type {GameContext} from '../../core/context';
import {readFieldGlb, fieldMaterials} from '../field/hamadera';

type Module=TerminalPart|'Garden'|'Ash'|'Ivory'|'Enamel'|'River'|'Border'|'CourtBase'|'Paving'|'Plinth'|'Yard'|'Girder'|'Tree'|'Plaza'|'End'|'Store'|'Shelter'|Home|'Tenga'|'Shin'|'Terrace'|'Sky'|'Vending'|'Plate'|'Soffit'|'Wall'|'Bench'|'Bridge'|'Balcony'|'Bay';
type Group={byMinato:boolean;name:Module; matrices:THREE.Matrix4[]; parent:THREE.Object3D};
type Kit={low:boolean; meshes:Map<string,THREE.Mesh>; groups:Map<string,Group>};
const kits=new WeakMap<THREE.Scene,Kit>();

export async function loadNorth(ctx:GameContext,low:boolean) {
  const north=ctx.route.coastalLandmarks?.some(m=>m.label==='大和川橋梁') || ctx.route.stations.some(st=>st.name==='湊');
  const mid=ctx.route.stations.some(st=>['忠岡','春木','和泉大宮','岸和田','蛸地蔵','貝塚','二色浜','鶴原','井原里'].includes(st.name));
  if(!north&&!mid)return;
  try {
    const urls=[];
    if(mid)urls.push(low?new URL('../field/senshu-mid-lite.glb.gz',import.meta.url):new URL('../field/senshu-mid.glb.gz',import.meta.url));
    if(mid)urls.push(low?new URL('../field/senshu-bank-lite.glb.gz',import.meta.url):new URL('../field/senshu-bank.glb.gz',import.meta.url));
    if(north)urls.push(low ? new URL('../field/north-city-lite.glb.gz',import.meta.url)
                                  : new URL('../field/north-city.glb.gz',import.meta.url));
    const meshes=new Map<string,THREE.Mesh>(),materials=new Set<THREE.MeshStandardMaterial>();
    const [roots,terminal,osaka]=await Promise.all([
      Promise.all(urls.map(url=>readFieldGlb(url))),
      north && terminalSection(ctx.route) ? loadTerminal(low) : null,
      north && terminalSection(ctx.route) ? loadOsakaSouth(low) : null,
    ]);
    for(const root of roots)root.traverse(o=>{
      if(o instanceof THREE.Mesh){meshes.set(o.name,o);materials.add(o.material);}
    });
    bindTerminal(terminal,meshes);
    if(osaka)bindTerminal(osaka.root,meshes);
    fieldMaterials(ctx,low,materials);
    // A small diffuse return, as the real cream lintels are visible
    // against the roof in midday shadow. Across the street the blue
    // glazing reflects the cooler sky. Leave the atlas night windows
    // as they are. The lite renderer has no sun shadow.
    const sheltered=new Set(['Nose','West','East','Capital','Apron','Brace','Soffit','Vault',
      'Cover','Fascia','Post','Arm','Knee','Gable','Arch','Sankaku','AvenueSpan','CrossFrame']);
    const sky=new Set(['SkyO','Swiss','Nankai','Arena','EbisuGate','Row','Gallery','BrickFlats','Rental','EastRow',
      'Round','Elbow','Alley','Diagonal','Honmachi','RedRoof','Toho','Seika','Kabuki',
      'Nansan','WestWing','NansanShops','NankaiArcade','Rakuza',
      'CityPassage','CityFront','NambanakaEast',
      'Centara','Residence','ParkTower','Approach','Hanazono','HanazonoWest','Inns','Airin','Concourse','WestGate']);
    const hallMaterials=new Map<THREE.Material,THREE.MeshStandardMaterial>();
    const townMaterials=new Map<THREE.Material,THREE.MeshStandardMaterial>();
    const pale=new Set(['Mast','Portal','Peg','Witness','Relay']);
    const steelMaterials=new Map<THREE.Material,THREE.MeshStandardMaterial>();
    for(const [name,part] of meshes){
      const type=name.split('_NM_')[1];
      const outside=sky.has(type)||name.includes('_OS_'), lattice=pale.has(type);
      if(!sheltered.has(type)&&!outside&&!lattice)continue;
      const source=part.material as THREE.MeshStandardMaterial;
      const shared=lattice?steelMaterials:outside?townMaterials:hallMaterials;
      let m=shared.get(source);
      if(!m){
        m=source.clone();
        shared.set(source,m);
        const previous=source.onBeforeCompile;
        const returnLight={value:new THREE.Color()};
        m.customProgramCacheKey=()=> 'north-station-warm';
        m.onBeforeCompile=(shader,renderer)=>{
          previous.call(source,shader,renderer);
          shader.uniforms.returnLight=returnLight;
          shader.fragmentShader='uniform vec3 returnLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            outgoingLight += diffuseColor.rgb*returnLight;
            #include <opaque_fragment>
          `);
        };
        const lit=m;
        ctx.events.on('frame',()=>{
          const night=ctx.light.night;
          if(lattice){
            // Galvanised webs and white witness posts pick up the sky
            // even when facing away from the orange western sun.
            const k=(low?.43:.638)*(1-night*night)+.049*night;
            returnLight.value.setRGB(k*.926,k*.974,k);
          }else if(outside){
            const k=(low?.063:.215)*(1-night)+.032*night;
            returnLight.value.setRGB(k*.77,k*.89,k);
          }else{
            const k=(low?.102:.354)*(1-night)+.241*night;
            returnLight.value.setRGB(k,k*.886,k*.711);
          }
          lit.roughness=source.roughness;
        });
      }
      part.material=m;
    }
    // Separate night light from the window shader. Only the milk-glass
    // strip on the cable tray uses cell 7 in these two meshes.
    for(const key of ['Shell_Tenga','Shell_Shin','Shell_Ash','Shell_Ivory','Shell_Enamel']){
      const part=meshes.get(key); if(!part)continue;
      const mat=part.material=(part.material as THREE.MeshStandardMaterial).clone();
      const night={value:0};
      mat.customProgramCacheKey=()=> 'north-hall';
      mat.onBeforeCompile=shader=>{
        shader.uniforms.northDusk=night;
        shader.fragmentShader='uniform float northDusk;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          #ifdef USE_MAP
          totalEmissiveRadiance += diffuseColor.rgb*.12*northDusk;
          if(vMapUv.x>.75 && vMapUv.y>.5 && vMapUv.y<.75)
            totalEmissiveRadiance+=vec3(.92,.89,.72)*(.4+1.7*northDusk);
          #endif
        `);
      };
      ctx.events.on('frame',()=>{night.value=ctx.light.night});
    }
    // Warm scattered roadway light beneath the crossing. Preserve the
    // Hamadera window shader on houses and the station lights above.
    for(const key of ['Shell_River','Shell_Soffit','Shell_Bridge','Shell_Plate','Shell_Plaza']){
      const mesh=meshes.get(key); if(!mesh)continue;
      const m=mesh.material=(mesh.material as THREE.MeshStandardMaterial).clone();
      const steel=key==='Shell_Bridge'||key==='Shell_Plate';
      m.emissive.setHex(steel?0x336152:key==='Shell_Plaza'?0x705d4a:0x6b695f);
      m.emissiveMap=m.map;
      m.emissiveIntensity=0;
      ctx.events.on('frame',()=>{m.emissiveIntensity=(steel?.48:.39)*ctx.light.night;});
    }
    kits.set(ctx.scene,{low,meshes,groups:new Map()});
    if(osaka)registerOsakaSouth(ctx.scene,osaka.plan,low,meshes);
  } catch(e) {
    console.warn('大阪・泉州の近景を読み込めないため標準の景観を使用',e);
  }
}

export function compactNorth(scene:THREE.Scene) {
  return kits.get(scene)?.low??true;
}

export function hasNorthPart(scene:THREE.Scene,name:Module) {
  return kits.get(scene)?.meshes.has('Shell_'+name)??false;
}

export function northPart(scene:THREE.Scene,name:Module,m:THREE.Matrix4,parent:THREE.Object3D=scene,byMinato=false){
  const kit=kits.get(scene);
  if(!kit?.meshes.has('Shell_'+name))return false;
  const size=houses.includes(name as Home)?155:name==='Balcony'?125:240;
  const key=[parent.id,name,byMinato,Math.floor(m.elements[12]/size),Math.floor(m.elements[14]/size)].join('/');
  let g=kit.groups.get(key);
  if(!g)kit.groups.set(key,g={name,matrices:[],parent,byMinato});
  g.matrices.push(m.clone());
  return true;
}

export function finishNorth(ctx:GameContext){
  const kit=kits.get(ctx.scene);
  if(!kit)return;
  senshuBanks(ctx,kit.low,kit.meshes);
  fitFixtures(ctx,kit);
  const chunks:{o:THREE.InstancedMesh;center:THREE.Vector3;limit:number}[]=[];
  // Use the parking slab's two rectangles in the selected route frame.
  // The southwest notch opens to the sky, including on reverse services.
  const roof:THREE.InstancedMesh[]=[];
  let toRoof:THREE.Matrix4|undefined;
  const eye=new THREE.Vector3();
  // Soft, cool return from the street. Use the baked atlas for occlusion
  // and albedo; the standard curtain shader still lights individual rooms.
  // Split only the Minato batches so Osaka retains its published exposure.
  const bounce=new Map<THREE.Material,THREE.MeshStandardMaterial>();
  function street(source:THREE.MeshStandardMaterial){
    let m=bounce.get(source);
    if(m)return m;
    m=source.clone();
    m.onBeforeCompile=source.onBeforeCompile;
    m.emissive.setRGB(.038,.048,.067);
    m.emissiveMap=m.map;
    m.emissiveIntensity=0;
    const lit=m;
    ctx.events.on('frame',()=>{
      lit.emissiveIntensity=ctx.light.night;
      lit.roughness=source.roughness;
    });
    bounce.set(source,m);
    return m;
  }
  for(const {name,matrices,parent,byMinato} of kit.groups.values()){
    if(name==='Garden'||name==='Border')plantBeds(ctx,parent,name,matrices);
    if(!matrices.length||landscapeGroup(ctx,parent,name,matrices,kit.meshes.get('Shell_'+name)))continue;
    for(const detail of [false,true]){
      const part=kit.meshes.get((detail?'Detail_':'Shell_')+name);
      if(!part)continue;
      const material=name==='NM_Crown'?broadleafMaterial(ctx.scene):
        byMinato?street(part.material as THREE.MeshStandardMaterial):part.material;
      if(!material)continue;
      const o=new THREE.InstancedMesh(part.geometry,material,matrices.length);
      o.name='North_'+part.name;
      if(byMinato)o.userData.minatoLot=true;
      matrices.forEach((m,i)=>{
        o.setMatrixAt(i,m);
        if(name==='NM_Crown'){
          const d=Math.sin(m.elements[12]*4+m.elements[14]*4.87);
          o.setColorAt(i,new THREE.Color(.71+.26*d,.82+.14*d,.84+.11*d));
        }
      });
      o.computeBoundingSphere();o.receiveShadow=!kit.low;o.castShadow=!kit.low&&!detail;
      // The passenger walk map reads ordinary meshes, not instance matrices.
      // Keep its previous furniture footprints separate from the rendered kit.
      if(parent!==ctx.scene)o.userData.boardingReference=true;
      parent.add(o);o.updateWorldMatrix(true,false);
      if(name==='NM_RoofLot'&&!detail)toRoof=o.matrixWorld.clone().multiply(matrices[0]).invert();
      if(name==='NM_Cooler'||name==='NM_Pipeway'||name==='NM_Hood'||name==='NM_PlantEnd'||name==='NM_Motor'||name==='NM_MotorB')roof.push(o);
      const {center,radius}=o.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
      // Keep the skyline on the southern approach, even after the small
      // station fittings and close-up architectural trim have gone.
      const tower=name==='NM_SkyO'||name==='NM_Swiss'||name==='NM_Nankai'||name==='NM_ParkTower'||name==='NM_Residence'||name==='NM_Centara'||name==='NM_Shikitsu'||name==='NM_Lantern';
      const range=tower?1800:name==='NM_Parks'?980:name.startsWith('NM_')?680:
        houses.includes(name as Home)?630:name==='Bridge'?800:name==='Balcony'?280:185;
      chunks.push({o,center,limit:radius+(detail?94:range)});
    }
  }
  if(toRoof){
    const inverse=toRoof;
    const west=NAMBA_WEST_EAVE.lat-24,south=9850-NAMBA_WEST_EAVE.from;
    for(const o of roof){
      // Keep the shadow casters, including their shadows on the
      // soffit. Suppress only the occluded colour pass. The rain depth
      // camera, picking and any subsequent draws see the whole kit.
      const count=o.count;
      const eastBank=o.name.endsWith('_Hood')||o.name.endsWith('_Cooler')||o.name.endsWith('_Pipeway');
      o.onBeforeRender=(_r,_s,camera,_g,mat)=>{
        if(camera!==ctx.camera||mat!==o.material)return;
        eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
        // With the west corner open, only hide a batch when the eye
        // and the entire batch lie under/over the same convex rectangle.
        if(eye.y<9.25&&Math.abs(eye.x)<49&&Math.abs(eye.z)<89&&
            (eastBank?eye.x>west+1:eye.z<south-1))o.count=0;
      };
      o.onAfterRender=()=>{o.count=count};
    }
  }
  ctx.events.on('frame',()=>{
    for(const {o,center,limit} of chunks)o.visible=ctx.camera.position.distanceTo(center)<limit+(o.visible?14:0);
  });
  kits.delete(ctx.scene);
}

const houses=['Tile','Hip','Flat','Court','Estate','Tower','Arcade','Office','High'] as const;
type Home=typeof houses[number];
const districts=new WeakMap<THREE.Scene,Map<number,number>>();

// Preserve the accepted OSM rectangle, including eaves, step, shrub and yard.
// Local +X is the front. Scale only within the supported range of each type.
export function fitHome(scene:THREE.Scene,parent:THREE.Matrix4,s:number,g:number,w:number,d:number,
                        floors:number,type:string,face:number,variant:number,byMinato=false,discarded=false){
 const kit=kits.get(scene);
 if(!kit||g<9||g>123||floors>14||!['a','h','c'].includes(type))return false;
 const small=type==='h'&&floors<=2;
 const name:Home=type==='c'?(floors>8?'High':Math.max(w,d)>32||floors<5?'Arcade':'Office'):small?(variant>.48?'Hip':'Tile'):floors<4?(Math.max(w,d)>13?'Court':'Flat'):floors<=6?'Estate':'Tower';
 const mesh=kit.meshes.get('Shell_'+name);
 if(!mesh)return false;
 let area=districts.get(scene);
 if(!area){area=new Map();districts.set(scene,area);}
 const key=Math.floor(s/100),used=area.get(key)??0;
 if(used>=23||small&&(used>=14||g>64))return false;
 const geometry=mesh.geometry;
 if(!geometry.boundingBox)geometry.computeBoundingBox();
 const bounds=geometry.boundingBox!,size=bounds.getSize(new THREE.Vector3());
 // Long blocks front on their long side. Never rotate the map footprint.
 const along=small||name==='Flat'?(Math.max(w,d)/Math.min(w,d)>1.4?w<=d:face%2===1):w<=d;
 const x=((along?w:d)-.18)/size.x, z=((along?d:w)-.18)/size.z;
 if(x<(small?.43:.47)||x>1.69||z<(type==='c'?.43:.51)||z>2.04)return false;
 // Reserve the original placement slot without emitting a second shell.
 area.set(key,used+1);
 if(discarded)return true;
 const sy=small?1:Math.max(.8,Math.min(1.23,(floors*3.05+1.24)/bounds.max.y));
 const angle=along?(face<2?Math.PI:0):(face<2?Math.PI/2:-Math.PI/2);
 const offset=bounds.getCenter(new THREE.Vector3());
 const m=parent.clone().multiply(new THREE.Matrix4().makeRotationY(angle))
  .scale(new THREE.Vector3(x,sy,z)).multiply(new THREE.Matrix4().makeTranslation(-offset.x,0,-offset.z));
 return northPart(scene,name,m,scene,byMinato);
}

// Keep replacement lots disjoint even where two OSM bounding rectangles
// overlap on a diagonal street. Test both local axes of both properties.
type Parcel={x:number,z:number,c:number,s:number,a:number,b:number};
function overlap(a:Parcel,b:Parcel){
 const x=b.x-a.x,z=b.z-a.z;
 const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
 return Math.abs(x*a.c+z*a.s)<a.a+c*b.a+s*b.b &&
        Math.abs(z*a.c-x*a.s)<a.b+s*b.a+c*b.b &&
        Math.abs(x*b.c+z*b.s)<b.a+c*a.a+s*a.b &&
        Math.abs(z*b.c-x*b.s)<b.b+s*a.a+c*a.b;
}
export function northNeighbours(ctx:GameContext,rows:number[][],extraLots=false){
 const bins=new Map<number,Parcel[]>(),lots=new Map<number[],Parcel>();
 if(!extraLots&&!kits.has(ctx.scene))return ()=>false;
 const append=(row:number[])=>{
  const [s,l,w,d,deg]=row;
  if(Math.abs(l)>190)return;
  const p=ctx.track.at(s,l,0),theta=ctx.track.trackAt(s).phi+deg*Math.PI/180;
  const lot={x:p.x,z:p.z,c:Math.sin(theta),s:-Math.cos(theta),a:Math.max(3,w)*.5,b:Math.max(3,d)*.5};
  lots.set(row,lot);
  const r=lot.a+lot.b;
  for(let i=Math.floor((p.z-r)/45);i<=Math.floor((p.z+r)/45);i++){
   if(!bins.has(i))bins.set(i,[]);
   bins.get(i)!.push(lot);
  }
 };
 rows.forEach(append);
 return (row:number[],inset=0,addIfFree=false)=>{
  let lot=lots.get(row);
  if(!lot){
   const [s,l,w,d,deg]=row,p=ctx.track.at(s,l,0),theta=ctx.track.trackAt(s).phi+deg*Math.PI/180;
   lot={x:p.x,z:p.z,c:Math.sin(theta),s:-Math.cos(theta),a:w*.5,b:d*.5};
  }
  const a=inset?{...lot,a:lot.a-inset,b:lot.b-inset}:lot;
  const r=a.a+a.b;
  for(let i=Math.floor((a.z-r)/45);i<=Math.floor((a.z+r)/45);i++)
   if(bins.get(i)?.some(b=>b!==lot&&Math.abs(b.x-a.x)<r+b.a+b.b&&overlap(a,b)))return true;
  if(addIfFree)append(row);
  return false;
 };
}

// Follow the exact two-vertex chords of the existing elevated deck. Cell 11
// is the same stained jointed concrete used on the Hamadera approaches.
export function deckFinish(scene:THREE.Scene,mesh:THREE.Mesh,from:number,to:number,
                           bounds:(s:number)=>[number,number],start:number,end:number){
 const part=kits.get(scene)?.meshes.get('Shell_Wall');
 const map=(part?.material as THREE.MeshStandardMaterial|undefined)?.map;
 if(!map||from<start||to>end)return mesh;
 const g=mesh.geometry,n=g.attributes.position.count;
 const coords=new Float32Array(n*3);
 for(let i=0;i<n;i+=2){
   const s=Math.min(from+i,to),[a,b]=bounds(s);
   coords.set([a+.25,s-from,b-a-.5,b-.25,s-from,b-a-.5],i*3);
 }
 g.setAttribute('slabCoord',new THREE.BufferAttribute(coords,3));
 const m=new THREE.MeshLambertMaterial({color:0xa69e8f,side:THREE.DoubleSide});
 m.customProgramCacheKey=()=> 'north-deck-v1';
 m.onBeforeCompile=shader=>{
   shader.uniforms.deckAtlas={value:map};
   shader.vertexShader='attribute vec3 slabCoord; varying vec3 slabST;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\n slabST=slabCoord;');
   shader.fragmentShader='uniform sampler2D deckAtlas; varying vec3 slabST;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 st=slabST.xy;
     vec2 uv=st/vec2(5.6,7.5);
     vec2 cell=(vec2(3.,1.)+.045+.91*fract(uv))*.25;
     vec3 stone=textureGrad(deckAtlas,cell,dFdx(uv)*.2275,dFdy(uv)*.2275).rgb;
     float seam=abs(mod(st.y+6.,12.)-6.);
     float edge=abs(mod(st.x+2.8,5.6)-2.8);
     float wear=sin(st.x*1.8+.27*sin(st.y*.47))+sin(st.x*4.7+.12*st.y);
     float width=max(.024,fwidth(st.y));
     diffuseColor.rgb*=mix(stone,vec3(.76),smoothstep(.25,1.8,width))*(1.+wear*.041);
     diffuseColor.rgb*=1.-.39*(1.-smoothstep(.01,.04+width,seam))*min(1.,.11/width);
     diffuseColor.rgb*=.78+.22*smoothstep(.025,.44,edge);
   `);
 };
 mesh.material=m;
 return mesh;
}

// Only move along the same platform. The front or back of a seat must
// never project across the island edge, a column or a stair enclosure.
function fitFixtures(ctx:GameContext,kit:Kit){
 const clearance=platformClearance(ctx);
 const reserved=new Map<THREE.Object3D,{x:number;z:number;w:number;d:number}[]>();
 for(const group of kit.groups.values()){
  const {name,parent}=group;
  if(name!=='Vending'&&name!=='Bench')continue;
  const vending=name==='Vending',w=vending?.39:.29,d=vending?.48:.79;
  const floors=parent.children.filter((o):o is THREE.Mesh<THREE.BoxGeometry>=>
   o instanceof THREE.Mesh&&o.geometry instanceof THREE.BoxGeometry&&!!o.userData.platformStation);
  const feet:StationFoot[]=[];
  if(!reserved.has(parent))reserved.set(parent,[]);
  const occupied=reserved.get(parent)!;
  group.matrices=group.matrices.filter(m=>{
   const x=m.elements[12],origin=m.elements[14];
   for(const dz of [0,1.3,-1.3,2.6,-2.6,3.9,-3.9,5.2,-5.2]){
    const z=origin+dz;
    if(occupied.some(b=>Math.abs(x-b.x)<w+b.w+.08&&Math.abs(z-b.z)<d+b.d+.08))continue;
    const slab=floors.find(f=>Math.abs(x-f.position.x)+w+.12<f.geometry.parameters.width/2&&
      Math.abs(z-f.position.z)+d+.15<f.geometry.parameters.depth/2);
    if(!slab)continue;
    const u=x-slab.position.x,v=z-slab.position.z;
    if(clearance.obstacles(slab).some(b=>b.x0<u+w+.06&&b.x1>u-w-.06&&b.z0<v+d+.08&&b.z1>v-d-.08))continue;
    m.elements[14]=z;
    occupied.push({x,z,w,d});
    const proxy=new THREE.Mesh(new THREE.BoxGeometry(w*2,vending?1.83:.8,d*2));
    proxy.visible=false;
    proxy.position.set(x,PLATFORM_TOP+(vending?.915:.4),z);
    proxy.name='north-fixture-clearance';
    parent.add(proxy);
    if(vending)feet.push({x,z,w:.76,d:.91});
    else for(const end of [-.52,.52])feet.push({x,z:z+end,w:.39,d:.11});
    return true;
   }
   return false;
  });
  const contact=stationFootMesh(feet,floors.map(f=>({x:f.position.x,z:f.position.z,w:f.geometry.parameters.width,d:f.geometry.parameters.depth})));
  if(contact){parent.add(contact);contact.updateWorldMatrix(true,false);cullByDistance(ctx,contact,85);}
 }
}

// Leave the established river, depot and terminal sections intact.
export function groundRange(f:{mapS:(s:number)=>number}|null|undefined,s:number){
 return !!f&&((s-f.mapS(255))*(s-f.mapS(1480))<0 ||
              (s-f.mapS(3290))*(s-f.mapS(5920))<0);
}
