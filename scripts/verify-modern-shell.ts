// Offline visual geometry QA. Does not start a browser, modify game state, or fetch route data.
import assert from 'node:assert/strict';
import { Raycaster, Vector3, Mesh, BufferGeometry } from 'three';
import { continuousCommuterShell } from '../src/world/trains/modern-continuous-shell';
import { GeoBatch } from '../src/world/batch';
const report=[] as object[];
for(const [id, length, width, aperture, roof] of [
  ['1000', 19.5, 1.372, [.61,1.114,3.233,3.383],3.61],
  ['2000', 18, 1.40, [.603,1.042,3.316,3.453],3.80],
  ['8000', 19.5, 1.415,[.559,1.172,3.261,3.459],3.84],
  ['9000',20,1.45,[-.30,.30,3.34,3.50],3.84],
] as const) {
  const batches=new GeoBatch();
  const {shell,face,endSection}=continuousCommuterShell(id,length,width,true,batches);
  assert(face);
  const meshes=[shell,face,batches.geometry('paint')].filter((x):x is BufferGeometry=>x!==null);
  for(const m of meshes) {
    for(const tag of ['position','normal','uv']) {
      const a=m.getAttribute(tag);
      if(a) assert(a.array.every(Number.isFinite),[id,tag].join(' '));
    }
  }
  const joins=endSection.length, cols=75; // 2 × (24 flat + 13 turning) + centre
  const body=shell.getAttribute('position'), bn=shell.getAttribute('normal'),front=face.getAttribute('position'),fn=face.getAttribute('normal');
  assert.equal(front.count/joins,cols);
  let maxPosition=0,maxNormal=0;
  for(let r=0;r<joins;r++) for(const ls of [true,false]){
    const a=r*cols+(ls?0:cols-1),b=ls?2*joins-2-r:r;
    for(const v of ['X','Y','Z'] as const) {
      maxPosition=Math.max(maxPosition,Math.abs(front['get'+v](a)-body['get'+v](b)));
      maxNormal=Math.max(maxNormal,Math.abs(fn['get'+v](a)-bn['get'+v](b)));
    }
  }
  assert.equal(maxPosition,0);assert.equal(maxNormal,0);assert.equal(shell.groups.length,2);
  const wf=new Mesh(face); wf.updateMatrixWorld(true);const vt=face.getAttribute('position'),i=face.index!;
  let degenerate=0;
  for(let k=0;k<i.count;k+=3){
    const a=new Vector3().fromBufferAttribute(vt,i.getX(k)),b=new Vector3().fromBufferAttribute(vt,i.getX(k+1)),c=new Vector3().fromBufferAttribute(vt,i.getX(k+2));
    if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-15)degenerate++;
  }
  // Verify the sign recess has four support corners at wing-center and that the crown remains joined.
  let signRays=0;
  for(const sign of [-1,1])for(const x of aperture.slice(0,2))for(const y of aperture.slice(2)){
    const ray=new Raycaster(new Vector3(sign*x,y,-length/2-3),new Vector3(0,0,1));
    assert(ray.intersectObject(wf).length, JSON.stringify({id,x:sign*x,y,roof}));
    signRays++;
  }
  report.push({id,joins:joins*2,maxPosition,maxNormal,triangles:i.count/3,degenerate,signRays});
}
console.log(JSON.stringify(report,null,2));
