import { turnoutTies } from './ties';
// Extra lines use real sleeper positions (the origin can change at a chunk
// boundary). Record these when ties are built. Select by CAMERA distance
// for the walking and external views, independently of the train's head.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { terminalSection } from './namba';
import { M } from '../batch';

export function terminalChairs(ctx:GameContext,gauge:number){
  const f=terminalSection(ctx.route);
  if(!f)return;
  const a=f.mapS(8390),b=f.mapS(10032);
  const inside=(s:number)=>(s-a)*(s-b)<=0;
  const groups=new Map<number,number[]>();
  const key=(x:number,z:number)=>x*65536+z;
  const cell=(x:number)=>Math.floor(x/16);
  function clip(s:number,lat:number,phi:number,y:number){
    const p=ctx.track.at(s,lat,y);
    const k=key(cell(p.x),cell(p.z));
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k)!.push(p.x,p.y,p.z,phi);
  }
  function record(s:number,lat:number,phi:number,y:number,gap=0){
    if(!inside(s))return;
    for(const offset of [-gauge,gauge]){
      // Where the switch blades converge there is one common fastening.
      if(gap*offset>0&&Math.abs(Math.abs(gap)-2*gauge)<.24)continue;
      clip(s,lat+offset,phi,y);
    }
  }

  // One low plate and the shoulders of two clips, open underneath.
  const pos:number[]=[],ix:number[]=[],colors:number[]=[];
  const color=new THREE.Color();
  function ledge(x:number,y:number,w:number,h:number,d:number,c:number){
    const j=pos.length/3;
    color.setHex(c);
    for(const z of [-1,1])for(const u of [-1,1])for(const v of [0,1]){
      pos.push(x+u*(w-v*.018)/2,y+h*v,z*(d-v*.018)/2);
      colors.push(color.r,color.g,color.b);
    }
    for(const k of [1,5,7,1,7,3,0,1,3,0,3,2,6,7,5,6,5,4,0,4,5,0,5,1,2,3,7,2,7,6])ix.push(j+k);
  }
  ledge(0,-.003,.291,.017,.186,0x493e38);
  for(const d of [-1,1])ledge(d*.082,.014,.072,.034,.101,0x826853);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(ix);geometry.computeVertexNormals();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  const mesh=new THREE.InstancedMesh(geometry,mat,1400);
  mesh.name='nmb-chair';mesh.userData.noShadow=true;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;
  ctx.scene.add(mesh);
  const last=new THREE.Vector3(Infinity,Infinity,Infinity);
  ctx.events.on('frame',()=>{
    const eye=ctx.camera.position;
    if(last.distanceToSquared(eye)<3.5)return;
    last.copy(eye);
    let count=0;
    for(let u=cell(eye.x-31);u<=cell(eye.x+31);u++)for(let v=cell(eye.z-31);v<=cell(eye.z+31);v++){
      const ties=groups.get(key(u,v));
      if(!ties)continue;
      for(let i=0;i<ties.length&&count<mesh.instanceMatrix.count;i+=4){
        const x=ties[i],y=ties[i+1],z=ties[i+2];
        if((x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2>31**2)continue;
        mesh.setMatrixAt(count++,M(x,y,z,-ties[i+3]));
      }
    }
    mesh.count=count;mesh.visible=count>0;
    if(count){
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,16*count);
      mesh.instanceMatrix.needsUpdate=true;
    }
  });
  return {inside,record,fan:turnoutTies(ctx,f,gauge,clip)};
}
