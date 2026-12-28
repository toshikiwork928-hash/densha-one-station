// Ray-cast from both sides of the interfaces in the actual scene, as for f55e4ed.
// Nominal points are local to the station. No height map or proxy can supply a hit.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import sites from './contacts.json';

export function contacts(scene:THREE.Scene,group:THREE.Object3D,name:keyof typeof sites,slabs:THREE.Mesh[]) {
  const shell=group.children.filter(o=>o.name.startsWith('Shell_'));
  const earth:THREE.Mesh[]=[];
  scene.traverse(o=>{if(o instanceof THREE.Mesh && o.name==='ground')earth.push(o);});
  const floor=[...slabs,...shell];
  const errors:string[]=[], ray=new THREE.Raycaster(), datum=group.position.y;
  ray.far=.253;
  let maxGap=0,maxError=0;
  function face(layer:THREE.Object3D[],x:number,z:number,y:number,dy:number) {
    ray.ray.origin.set(x,y,z).applyMatrix4(group.matrixWorld);
    ray.ray.direction.set(0,dy,0);
    const hit=ray.intersectObjects(layer,false)[0];
    if (!hit) {errors.push('missing face '+[x,z,y,dy]); return NaN;}
    return hit.point.y-datum;
  }
  function match(key:string,x:number,z:number,...errorsM:number[]) {
    const e=Math.max(...errorsM.map(Math.abs));
    if (!(e<.0005)) errors.push(key+' '+[x,z]+' error mm '+errorsM.map(a=>(a*1000).toFixed(3)));
    maxError=Math.max(maxError,e);
  }
  const probes=sites[name];
  for(const [x,z] of probes.earth) {
    const surface=face(earth,x,z,.01,-1),base=face(shell,x,z,-.06,1);
    match('ground',x,z,surface-base-.005,surface+.02);
    maxGap=Math.max(maxGap,base-surface);
  }
  for(const [x,z,h] of probes.feet) {
    const surface=face(floor,x,z,h+.019,-1),base=face(shell,x,z,h-.019,1);
    match('foot',x,z,surface-h,base-h);
    maxGap=Math.max(maxGap,base-surface);
  }
  for(const [x,z,top,soffit,offset,across] of probes.hangers) {
    for(const dz of [-offset,0,offset]){
      const a=across?x+dz:x,b=across?z:z+dz,mid=(top+soffit)/2;
      const lamp=face(shell,a,b,mid,-1),ceiling=face(shell,a,b,mid,1);
      const foot=face(shell,a,b,top-.01,1),head=face(shell,a,b,soffit+.01,-1);
      match('light',a,b,lamp-top,ceiling-soffit,lamp-foot-.002,head-ceiling-.002);
      maxGap=Math.max(maxGap,foot-lamp,ceiling-head);
    }
  }
  assert(!errors.length,name+' '+errors.length+' contacts '+errors.slice(0,20).join(' / '));
  return {ground:probes.earth.length,feet:probes.feet.length,supports:probes.hangers.length*3,
    maxGapMM:+(1000*maxGap).toFixed(3),worstAbsMM:+(1000*maxError).toFixed(3)};
}
