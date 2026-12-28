import { Box3, Frustum, Matrix4, Vector3 } from 'three';
import type { Material, Mesh, PerspectiveCamera } from 'three';

// Long profiles can run for kilometres past the terminal. Their single
// bounding sphere admits nearly all those triangles to the cab view.
// Restrict only the ends of the original index buffer. Sharing the row at
// a boundary preserves every corner, UV and normal on both sides.
const routes=new WeakMap<Material,{eye:PerspectiveCamera,centre:Vector3;south:Vector3[]}>();
const frustum=new Frustum(), clip=new Matrix4();

export function markTerminalRails(eye:PerspectiveCamera,centre:Vector3,rails:Material,bed:Material,south:Vector3[]=[]){
  const section={eye,centre,south};
  routes.set(rails,section);
  routes.set(bed,section);
}

export function railBounds(mesh:Mesh,mat:Material,rows:number,width:number){
  const section=routes.get(mat);
  if(!section||rows<=96)return;
  const g=mesh.geometry;
  const stride=6*(width-1);
  if(!g.index||g.index.count!==(rows-1)*stride)return;
  const spans:Box3[]=[];
  const p=new Vector3(),pos=g.getAttribute('position');
  for(let start=0;start<rows-1;start+=96){
    const last=Math.min(start+96,rows-1);
    const box=new Box3();
    for(let i=start*width;i<(last+1)*width;i++)box.expandByPoint(p.fromBufferAttribute(pos,i));
    spans.push(box.expandByScalar(.25));
  }
  const max=g.index.count;
  let changed=false;
  mesh.onBeforeRender=(_renderer,_scene,camera,_g,material)=>{
    if(camera!==section.eye||material!==mat)return;
    if(camera.position.distanceToSquared(section.centre)>1250**2 &&
       !section.south.some(p=>camera.position.distanceToSquared(p)<680**2))return;
    if(g.drawRange.count!==Infinity||g.drawRange.start!==0)return;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    let left=0,right=spans.length;
    while(left<right&&!frustum.intersectsBox(spans[left]))left++;
    while(right>left&&!frustum.intersectsBox(spans[right-1]))right--;
    if(left===0&&right===spans.length)return;
    const start=Math.min(max,left*96*stride);
    g.setDrawRange(start,Math.min(max,right*96*stride)-start);
    changed=true;
  };
  mesh.onAfterRender=()=>{
    if(changed){g.setDrawRange(0,Infinity);changed=false}
  };
}
