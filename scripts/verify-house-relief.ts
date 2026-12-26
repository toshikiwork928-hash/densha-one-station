import assert from 'node:assert/strict';
import { GeoBatch, M, P } from '../src/world/batch';
import { houseJamb, houseSiding, houseTrim } from '../src/world/house-relief';
import { Vector3 } from 'three';
const g=new GeoBatch(new Set(['photoFacade']));
const uv=[.173,.286,.628,.452] as const;
g.add('photoFacade',houseSiding,M(0,3,0,0,8,6,1),0xffffff,uv);
const wall=g.geometry('photoFacade')!;
const {position:p,uv:t,color:c}=wall.attributes;
for(let i=0;i<p.count;i++){
  assert(Math.abs(t.getX(i)-(uv[0]+(p.getX(i)/8+.5)*(uv[2]-uv[0])))<1e-6);
  assert(Math.abs(t.getY(i)-(uv[1]+p.getY(i)/6*(uv[3]-uv[1])))<1e-6);
  assert(Math.abs(c.getX(i)-(p.getY(i)>5.99 ? .45 : p.getY(i)<.01 ? .56 : 1))<.005);
}
const base=new GeoBatch();
base.add('body',P.plane,M(0,0,0),0xffffff);
assert.equal(base.geometry('body')!.attributes.color.getX(0),1);
for(let i=0;i<houseJamb.count;i++){
 const n=new Vector3().fromArray(houseJamb.nrm,i*3);
 assert(n.z>0 && Math.abs(n.length()-1)<.001);
 assert(houseJamb.pos[i*3+2]<.06);
}
houseTrim(g,7,8,0xded2cf,true);
const trim=g.geometry('body')!;
trim.computeBoundingBox();
assert(trim.boundingBox!.max.z<=4.16);
assert(trim.boundingBox!.min.z>=-4.15);
assert(trim.boundingBox!.max.x<3.8 && trim.boundingBox!.min.x> -3.8);
console.log('Siding: UV, occlusion, shared batch fallback, reveal normals and trim extents OK', {
 wallTriangles:p.count/3,trimTriangles:trim.attributes.position.count/3,revealTriangles:houseJamb.count/3
});
