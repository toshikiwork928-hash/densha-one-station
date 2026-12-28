// Between Shin-Imamiya and Suminoe. One measured street plan, seen in both
// directions. The operating lines and the surrounding town RNG stay in place.
import * as THREE from 'three';
import type { GameContext } from '../../core/context';
import { readFieldGlb } from '../field/hamadera';
import { cullByDistance } from '../cull';
import { terminalSection } from './namba';
import { southRange } from './osaka-south-range';

type Plan = {names:string[]; bounds:number[][]; sites:number[][]};
type Kit = {plan:Plan; low:boolean; meshes:Map<string,THREE.Mesh>};
const kits=new WeakMap<THREE.Scene,Kit>();

export async function loadOsakaSouth(low:boolean) {
  try {
    const asset=low ? new URL('../field/osaka-south-lite.glb.gz',import.meta.url)
                    : new URL('../field/osaka-south.glb.gz',import.meta.url);
    const [root,{default:plan}]=await Promise.all([readFieldGlb(asset),import('../field/osaka-south-lots.json')]);
    for(const key of [...plan.names,'PocketPark']){
      if(!root.getObjectByName('Shell_OS_'+key)||(!low&&!root.getObjectByName('Detail_OS_'+key)))
        throw Error('missing house '+key);
    }
    return {root,plan};
  } catch(error) {
    console.warn('大阪市南部の近景を読めないため旧景観を使用',error);
    return null;
  }
}

export function registerOsakaSouth(scene:THREE.Scene,plan:Plan,low:boolean,meshes:Map<string,THREE.Mesh>) {
  if([...plan.names,'PocketPark'].every(key=>meshes.has('Shell_OS_'+key)&&(low||meshes.has('Detail_OS_'+key))))
    kits.set(scene,{plan,low,meshes});
}

type Lot = {matrix:THREE.Matrix4; tint:THREE.Color; sphere:THREE.Sphere; range:number; near:boolean};
type Batch = {lots:Lot[]; shell:THREE.InstancedMesh; detail?:THREE.InstancedMesh};
function put(mesh:THREE.InstancedMesh,lot:Lot) {
  mesh.setMatrixAt(mesh.count,lot.matrix);
  mesh.setColorAt(mesh.count++,lot.tint);
}

// The first render of each frame may be the rain occlusion camera. Keep its
// surroundings resident and cull against the *current* cab projection after
// the camera update, including a change of cab angle while stopped.
function batches(ctx:GameContext,kit:Kit,groups:Lot[][]) {
  const all:Batch[]=[];
  for(const [index,lots] of groups.entries()){
    if(!lots.length)continue;
    const part=(detail:boolean)=>{
      const key=(detail?'Detail_OS_':'Shell_OS_')+kit.plan.names[index];
      const source=kit.meshes.get(key)!;
      const mesh=new THREE.InstancedMesh(source.geometry,source.material,lots.length);
      mesh.name='osaka-'+key;
      mesh.count=0;
      for(const lot of lots)put(mesh,lot);
      mesh.receiveShadow=!kit.low;
      mesh.castShadow=!kit.low&&!detail;
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      ctx.scene.add(mesh);
      return mesh;
    };
    all.push({lots,shell:part(false),detail:kit.low?undefined:part(true)});
  }
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4();
  const last=new THREE.Vector3(Infinity,0,0),rotation=new THREE.Quaternion(),projection=new THREE.Matrix4();
  const previous=ctx.scene.onBeforeRender;
  ctx.scene.onBeforeRender=function(...args){
    previous.apply(this,args);
    const camera=args[2];
    if(camera!==ctx.camera){
      if(Number.isFinite(last.x))return;
      // First wet frame, before there has been a colour pass.
      ctx.camera.updateMatrixWorld();
    }
    const eye=ctx.camera;
    if(last.distanceToSquared(eye.position)<1.44 && rotation.angleTo(eye.quaternion)<.012 &&
        projection.equals(eye.projectionMatrix))return;
    last.copy(eye.position);
    rotation.copy(eye.quaternion);
    projection.copy(eye.projectionMatrix);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection,eye.matrixWorldInverse));
    for(const {lots,shell,detail} of all){
      shell.count=0;
      if(detail)detail.count=0;
      for(const lot of lots){
        const d=lot.sphere.center.distanceToSquared(last);
        if(d>lot.range || d>112*112&&!frustum.intersectsSphere(lot.sphere))continue;
        put(shell,lot);
        if(detail){
          const r=(lot.near?105:90)+lot.sphere.radius;
          lot.near=d<r*r;
          if(lot.near)put(detail,lot);
        }
      }
      upload(shell);
      if(detail)upload(detail);
    }
  };
}
function upload(mesh:THREE.InstancedMesh) {
  mesh.visible=mesh.count>0;
  if(!mesh.visible)return;
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
  mesh.instanceColor!.clearUpdateRanges();
  mesh.instanceColor!.addUpdateRange(0,mesh.count*3);
  mesh.instanceMatrix.needsUpdate=true;
  mesh.instanceColor!.needsUpdate=true;
}

export function installOsakaSouth(ctx:GameContext,buildings:number[][],
  protectedLot:(s:number,l:number)=>boolean,ground:(s:number,l:number)=>number) {
  const kit=kits.get(ctx.scene),frame=terminalSection(ctx.route);
  if(!kit||!frame)return;
  kits.delete(ctx.scene);
  const {plan,low}=kit;
  const removed=new Set(buildings.filter(southRange(frame,protectedLot)));
  const lots=buildings.filter(row=>!removed.has(row));
  const parcelRows=new Set<number[]>();
  const groups:Lot[][]=plan.names.map(()=>[]);
  const shadows:{x:number;y:number;z:number;angle:number;s:number;l:number;w:number;d:number}[]=[];
  for(const [u,v,w,d,angle,turn,h,index] of plan.sites){
    const s=frame.mapS(u),l=frame.mapL(v);
    const [x0,,z0,x1,y1,z1]=plan.bounds[index];
    const key=plan.names[index];
    const use=['Shop','Awning','Mart','Office','Market'].includes(key)?99:h>10.8?97:104;
    const row=[s,l,w,d,angle,Math.max(1,Math.round((h-.96)/3.05)),use];
    lots.push(row);
    parcelRows.add(row);
    const p=ctx.track.at(s,l,0);
    p.y=ground(s,l);
    const a=Math.PI/2-ctx.track.trackAt(s).phi-angle*Math.PI/180;
    const matrix=new THREE.Matrix4().makeRotationY(a-(frame.rev?Math.PI:0)-turn*Math.PI/2);
    // Uniform foundation line. Both qualities use the union of all eaves,
    // verandas and gutters so switching detail cannot expand the lot.
    matrix.scale(new THREE.Vector3(((turn%2?d:w)-.085)/(x1-x0),h/y1,((turn%2?w:d)-.085)/(z1-z0)));
    matrix.setPosition(p).multiply(new THREE.Matrix4().makeTranslation(-(x0+x1)/2,0,-(z0+z1)/2));
    const t=Math.sin(97*u+13*v),b=.956+.086*Math.sin(31*u-2*v);
    const tint=new THREE.Color(b+.058*t,b+.009*t,b-.049*t);
    const sphere=new THREE.Sphere(new THREE.Vector3(p.x,p.y+h*.5,p.z),Math.hypot(w,d,h)*.5+9);
    const reach=(low?440:575)+sphere.radius+Math.max(0,h-9)*6;
    groups[index].push({matrix,tint,sphere,range:reach*reach,near:false});
    if(Math.abs(v-5)<71)shadows.push({x:p.x,y:p.y,z:p.z,angle:a,s,l,w,d});
  }
  batches(ctx,kit,groups);
  // The real open ground at 410 m is Higashikohama 1 park. Fit the lamp,
  // bars and screens once, only when the corresponding mapped polygon
  // survives assembly of this route. No new ground over the viaduct.
  const park=(s0:number,s1:number,l0:number,l1:number)=>{
    const s=frame.mapS(5213.575),l=frame.mapL(37.175);
    if(s0>s||s1<s||l0>l||l1<l||Math.abs(s1-s0-17)>.2||Math.abs(l1-l0-28.4)>.2)return false;
    for(const prefix of low?['Shell']:['Shell','Detail']){
      const prop=kit.meshes.get(prefix+'_OS_PocketPark')!;
      const mesh=new THREE.Mesh(prop.geometry,prop.material);
      mesh.name='osaka-park-'+prefix;
      mesh.position.copy(ctx.track.at(s,l,0));
      mesh.position.y=ground(s,l)+.043;
      mesh.rotation.y=Math.PI/2-ctx.track.trackAt(s).phi+10.26*Math.PI/180-(frame.rev?Math.PI:0);
      mesh.receiveShadow=!low;
      mesh.castShadow=!low&&prefix==='Shell';
      ctx.scene.add(mesh);
      cullByDistance(ctx,mesh,prefix==='Shell'?245:118);
    }
    return true;
  };
  return {lots,removed,shadows,park,parcelRows};
}
