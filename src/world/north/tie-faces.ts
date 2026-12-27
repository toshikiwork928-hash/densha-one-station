import * as THREE from 'three';

// A group contains many copies of the same sleeper, including its
// chamfers. A given face is unnecessary only if it is back-facing on
// *every* copy. Preserve the original index for shadows, overhead depth,
// ray tests and the next draw. There is no substitution by range.
export function tieFaces(mesh:THREE.InstancedMesh) {
  const source=mesh.geometry, all=source.index;
  if(!all||!mesh.count||!mesh.boundingSphere||all.count%6||all.count>60)return;
  const anchor=mesh.boundingSphere.center.clone();
  const normal=new THREE.Vector3(),point=new THREE.Vector3();
  const matrix=new THREE.Matrix4(),inverse=new THREE.Matrix3();
  const quads=Array.from({length:all.count/6},(_,i)=>{
    const at=all.getX(i*6);
    return {
      n:new THREE.Vector3().fromBufferAttribute(source.getAttribute('normal'),at),
      p:new THREE.Vector3().fromBufferAttribute(source.getAttribute('position'),at),
      range:new THREE.Box3(),offset:-Infinity,
    };
  });
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    inverse.getNormalMatrix(matrix);
    for(const q of quads){
      normal.copy(q.n).applyNormalMatrix(inverse);
      point.copy(q.p).applyMatrix4(matrix).sub(anchor);
      q.range.expandByPoint(normal);
      q.offset=Math.max(q.offset,-normal.dot(point));
    }
  }
  // The support of the normal bounds plus the largest signed offset
  // bounds dot(eye - point, normal) from above even on the curve.
  const support=(x:number,a:number,b:number)=>x*(x<0?a:b);
  const variants=new Map<number,THREE.BufferAttribute>();
  variants.set((1<<quads.length)-1,all);
  const geometry=mesh.geometry=source.clone();
  geometry.setIndex(all);
  mesh.onBeforeRender=(_r,_scene,camera,_g,material)=>{
    if(!(camera instanceof THREE.PerspectiveCamera)||material.side!==THREE.FrontSide)return;
    const {x,y,z}=mesh.worldToLocal(point.setFromMatrixPosition(camera.matrixWorld)).sub(anchor);
    // Retain grazing faces too. Sub-pixel rounding of a distant edge
    // may give it a raster sample even when the plane is just beyond
    // tangency. At 200 m the allowance is about two degrees.
    const margin=.025+.031*point.length();
    let mask=0;
    for(let i=0;i<quads.length;i++){
      const {min:a,max:b}=quads[i].range;
      if(support(x,a.x,b.x)+support(y,a.y,b.y)+support(z,a.z,b.z)+quads[i].offset>=-margin)mask|=1<<i;
    }
    let index=variants.get(mask);
    if(!index){
      const visible:number[]=[];
      for(let i=0;i<quads.length;i++)if(mask&(1<<i)){
        for(let j=0;j<6;j++)visible.push(all.getX(i*6+j));
      }
      index=new THREE.Uint16BufferAttribute(visible,1);
      variants.set(mask,index);
    }
    geometry.setIndex(index);
  };
  mesh.onAfterRender=()=>geometry.setIndex(all);
}
