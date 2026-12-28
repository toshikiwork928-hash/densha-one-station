import assert from 'node:assert/strict';
import * as THREE from 'three';
import plans from '../../src/world/field/station-pilot.json';

// Probe the shipped shell in its actual station frame, including the up route.
export function checkContacts(scene:THREE.Scene,group:THREE.Object3D,name:keyof typeof plans){
  const shell=group.children.filter(m=>m.name.startsWith('Shell_'));
  const earth:THREE.Mesh[]=[],deck:THREE.Mesh[]=[];
  scene.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    if(o.name==='ground')earth.push(o);
    if(o.material.name==='viaduct-concrete')deck.push(o);
  });
  const datum=group.position.y+plans[name].ground,ray=new THREE.Raycaster();
  ray.far=.24;
  function face(target:THREE.Object3D[],x:number,z:number,y:number,dy:number){
    ray.ray.origin.set(x,y+plans[name].ground,z).applyMatrix4(group.matrixWorld);
    ray.ray.direction.set(0,dy,0);
    const hit=ray.intersectObjects(target,false)[0];
    assert(hit,name+' missing face at '+[x,z,y,dy]);
    return hit.point.y-datum;
  }
  function seat(x:number,z:number){
    const grade=face(earth,x,z,.01,-1),base=face(shell,x,z,-.06,1);
    assert(Math.abs(grade-base-.005)<.0005,name+' footing '+[x,z,base,grade]);
  }
  function light(x:number,z:number,top:number,ceiling:number,offset:number,across=false){
    for(const delta of [-offset,0,offset]){
      const a=across?x+delta:x,b=across?z:z+delta,mid=(top+ceiling)/2;
      // The first faces from *inside* a hanger must be the housing and soffit.
      // From the opposite side, its two ends must sit inside those solids.
      const lower=face(shell,a,b,mid,-1),upper=face(name==='七道'?deck:shell,a,b,mid,1);
      const foot=face(shell,a,b,top-.01,1),head=face(shell,a,b,ceiling+.01,-1);
      assert([lower-top,upper-ceiling,lower-foot-.002,head-upper-.002].every(v=>Math.abs(v)<.0005),
        name+' light '+[a,b,lower,upper,foot,head]);
    }
  }
  if(name==='七道'){
    seat(-21.04,1.67);seat(-14.65,1.67);seat(-18.4,13.7);
    for(const s of [-1,1]){
      for(const x of [-6.3,6.3])seat(x,s*3.52);
      light(-5.72,s*1.75,7.7145,7.9,1.67,true);
      light(1.565,s*1.91,7.8415,7.9,.52);
      light(1.84,s*2.611,7.7665,7.9,.31);
    }
  }else{
    seat(-19,97);seat(-19.23,108);seat(-14,90);seat(-10.1,101);
    for(const s of [-1,1]){
      const entry=s<0?-15:11.17;
      seat(entry,108.94);seat(entry,103.04);
      seat(s*11,75);seat(s*9.8,87.1);seat(s*11.77,97.21);
      // Probe the exposed half of each post, clear of the last landing.
      for(const z of [74.61,81.11,87.04,93.705])seat(s*12.534,z);
      for(const z of [77.26,85.621,91.445])light(s*10.164,z,4.2425,4.402,.52);
    }
  }
}
