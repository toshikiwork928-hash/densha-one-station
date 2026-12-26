import * as THREE from 'three';
import type {GameContext} from '../../core/context';
import {mountField} from './hamadera';
import {railKit} from './station-entries';
import {minatoFrame,senshuParcel,terraceStation} from './minato-spans';

type Name='RailEdge'|'RailRoof'|'RailWall'|'RailCoping';
const center={RailEdge:318,RailRoof:306,RailWall:324,RailCoping:336};
type Source=THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;

// Blender has a single ten-metre bay per section. Only the transforms
// change between island/side platforms and between travel directions.
function bays(ctx:GameContext,kind:Name,place:(mesh:Source,root:THREE.Group)=>void){
  const kit=railKit(ctx);
  if(!kit)return false;
  const root=new THREE.Group();
  root.name='RailKit_'+kind;
  for(const prefix of ['Shell_','Detail_']){
    const source=kit.catalog.getObjectByName(prefix+kind) as Source|undefined;
    if(source)place(source,root);
  }
  root.updateMatrixWorld(true);
  mountField(ctx,root,kit.low,false);
  return true;
}

export function fitPlatform(ctx:GameContext,station:string,group:THREE.Group,kind:'RailRoof'|'RailEdge',
    length:number,xs:number[],heightsOrSides:number[],width:number){
  if(ctx.route.id!=='sakuragaoka'&&station!=='湊'&&station!=='石津川'&&!terraceStation(station))return false;
  return bays(ctx,kind,(source,root)=>{
    const n=Math.round(length/10),pitch=length/n;
    const part=source.geometry.clone();
    part.translate(-center[kind],0,0);
    const mat=source.material.clone();
    const roof=kind==='RailRoof';
    // The running-line checker reserves 1.55 m below the white edge.
    // Leave a short overhang below the existing 1.51/1.54 m walking edge.
    if(!roof)part.scale(.78,1,1).translate(-.048,0,0);
    if(roof){
      const glow={value:0};
      ctx.events.on('frame',()=>{glow.value=ctx.light.night;});
      mat.customProgramCacheKey=()=> 'rail-soffit';
      mat.onBeforeCompile=shader=>{
        shader.uniforms.soffit=glow;
        shader.fragmentShader='uniform float soffit;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          #ifdef USE_MAP
            if(vMapUv.x>.5 && vMapUv.x<.75 && vMapUv.y<.25)
              totalEmissiveRadiance+=vec3(1.,.96,.87)*(.24+soffit);
          #endif`);
      };
    }
    group.updateMatrixWorld(true);
    const instance=new THREE.InstancedMesh(part,mat,n*xs.length);
    instance.name=source.name;
    const m=new THREE.Matrix4();
    xs.forEach((x,j)=>{
      const side=roof?1:heightsOrSides[j];
      for(let i=0;i<n;i++){
        m.makeScale(roof?width/6.2:side,1,pitch/10*side)
          .setPosition(x,roof?heightsOrSides[j]:0,-length/2+(i+.5)*pitch)
          .premultiply(group.matrixWorld);
        instance.setMatrixAt(j*n+i,m);
      }
    });
    root.add(instance);
  });
}

// Recess only the relevant vertical render face behind the profiled return.
// The top rectangle, white band, slab extents and the registered floor stay put.
export function recessEdge(mesh:THREE.Mesh<THREE.BoxGeometry>,side:number){
  const p=mesh.geometry.attributes.position,normal=mesh.geometry.attributes.normal;
  for(let i=0;i<p.count;i++)if(normal.getX(i)*side>.99)p.setX(i,p.getX(i)-side*.21);
}

// Follow the exact world-space edge on the two approaches. Bend the exported
// sections at vertex positions, so station flares don't leave triangular gaps.
export function fitWall(ctx:GameContext,from:number,to:number,side:number,bounds:(s:number)=>[number,number]){
  const frame=minatoFrame(ctx.route);
  if(!frame||!railKit(ctx))return;
  // The supplied spans have already been cut at the Hagoromo branch.
  const local=frame.physical((from+to)/2)<6000;
  const a=frame.routeS(local?110:7810),b=frame.routeS(local?5395:10600);
  const start=Math.max(from,Math.min(a,b)),end=Math.min(to,Math.max(a,b));
  if(end-start<10)return;
  const station=ctx.route.stations.find(st=>st.name==='湊')!.platform;
  const half=(station.to-station.from)*.425;
  const total=Math.round((end-start)/10),pitch=(end-start)/total;
  bays(ctx,'RailWall',(source,root)=>{
    const g=source.geometry,idx=g.index!,pos=g.attributes.position;
    const color=g.attributes.color,uv=g.attributes.uv;
    const mat=source.material.clone();
    for(let first=0;first<total;first+=16){
      const n=Math.min(16,total-first),count=n*pos.count;
      const xyz=new THREE.BufferAttribute(new Float32Array(count*3),3);
      const tint=new THREE.BufferAttribute(new Float32Array(count*3),3);
      const tex=new THREE.BufferAttribute(new Float32Array(count*2),2);
      const triangles:number[]=[];
      for(let i=0;i<n;i++){
        const k=i*pos.count;
        for(let j=0;j<pos.count;j++){
          const s=start+(first+i+.5-side*pos.getZ(j)/10)*pitch;
          const lat=bounds(s)[side<0?0:1]+side*(pos.getX(j)-center.RailWall);
          // The 2021 views across the open platform show the roofs beyond
          // a low solid parapet. Lift the coping, not the plinth at the deck.
          const y=pos.getY(j);
          const lift=Math.min(1,Math.max(0,(half+5-Math.abs(frame.physical(s)-9310))/10));
          const p=ctx.track.at(s,lat,y+lift*1.23*THREE.MathUtils.clamp((y-.21)/.744,0,1));
          xyz.setXYZ(k+j,p.x,p.y,p.z);
          tint.setXYZ(k+j,color.getX(j),color.getY(j),color.getZ(j));
          tex.setXY(k+j,uv.getX(j),uv.getY(j));
        }
        for(let j=0;j<idx.count;j++)triangles.push(k+idx.getX(j));
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',xyz);geo.setAttribute('color',tint);geo.setAttribute('uv',tex);
      geo.setIndex(triangles);geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,mat);mesh.name=source.name;root.add(mesh);
    }
  });
  return [start,end];
}

// Keep the horizontal apron inside the original roof outline. A single
// group for each run of buildings, using the same LOD as the station bays.
export function apartmentCopings(ctx:GameContext) {
  const frame=minatoFrame(ctx.route);
  if(!frame||!railKit(ctx)?.catalog.getObjectByName('Shell_RailCoping'))return;
  const parts:THREE.Matrix4[]=[];
  return {
    add(s:number,gap:number,base:THREE.Matrix4,w:number,d:number,y:number){
      const q=frame.physical(s);
      if(!senshuParcel(q)||gap>110||Math.min(w,d)<8||Math.max(w,d)>34)return;
      parts.push(new THREE.Matrix4().makeScale(w/10,1,d/10).setPosition(0,y,0).premultiply(base));
    },
    mount(){
      if(!parts.length)return;
      bays(ctx,'RailCoping',(source,root)=>{
        const geo=source.geometry.clone().translate(-center.RailCoping,0,0);
        const inst=new THREE.InstancedMesh(geo,source.material.clone(),parts.length);
        inst.name=source.name;
        parts.forEach((matrix,i)=>inst.setMatrixAt(i,matrix));
        root.add(inst);
      });
    }
  };
}
