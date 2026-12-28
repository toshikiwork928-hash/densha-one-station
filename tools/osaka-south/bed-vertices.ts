import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

// A sample above the deck intersects a wider part of the sloped ballast
// when it is topped up. Independently compare the actual horizontal vertices,
// texture coordinates, topology, transforms, toes and all unmodified heights.
export function originalBallast(c,frame) {
  const material=c.scene.getObjectByName('nmb-yard-ballast')?.material;
  assert(material);
  const digest=createHash('sha256');
  const hash=data=>digest.update(JSON.stringify(data)+'\n');
  const top:number[][]=[];
  let count=0,meshes=0,toes=0;
  const from=frame.mapS(3210);
  const rate=5230/(frame.mapS(8440)-from);
  c.scene.traverse(m=>{
    if(!m.isMesh||m.material!==material||m.name.startsWith('osaka-shoulders-'))return;
    assert(!m.isInstancedMesh&&!m.isBatchedMesh,m.name);
    const {index,attributes:{position,uv}}=m.geometry;
    const n=position.count;
    assert(uv.count===n&&index);
    meshes++;count+=n;
    hash([m.name,n,index.count,...m.matrixWorld.elements]);
    digest.update(index.array);
    digest.update(uv.array);
    const points=position.array.slice();
    for(let i=0;i<n;i++){
      const s=3210+(uv.getY(i)*3.2-from)*rate;
      if(s<3209.99||s>8440.01)continue;
      // These straight and diverging tracks have a four-point profile.
      // Check the row on the actual extrusion before labelling either edge.
      const u=uv.getX(i)*3.2;
      assert(Math.abs(u-[0,.9,3.7,4.6][i%4])<.00001,[m.name,i,s,u].join(','));
      if(i%4===0||i%4===3){toes++;continue;}
      top.push([s,position.getY(i)]);
      points[i*3+1]=0; // Compare this coordinate separately below.
    }
    digest.update(points);
  });
  assert(top.length===toes&&toes>10000);
  return {count,meshes,toes,sha256:digest.digest('hex'),top};
}
