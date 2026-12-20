import * as THREE from 'three';
import { basePart, M, P, type GeoBatch } from '../batch';
import { rapitPoint } from './rapit-profile';

type V = THREE.Vector3;
type Sample = (u:number,v:number)=>V;
const Y = new THREE.Vector3(0,1,0);
const rim=basePart(new THREE.CylinderGeometry(.5,.5,1,24));
const rimRing=basePart(new THREE.TorusGeometry(1,.074,6,24).rotateX(-Math.PI/2));

/** All the nose panels, details and wipers stay in the original two draw batches. */
export function rapitParts(b:GeoBatch,hz:number) {
  const rel = (p:V)=>new THREE.Vector3(p.x,p.y,p.z-hz);
  function patch(side:number,n:number,m:number,sample:Sample,color:number,key='paint',include?:(i:number,j:number)=>boolean) {
    const pos:number[]=[],index:number[]=[];
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
      const p=sample(i/n,j/m);
      pos.push(p.x,p.y,p.z-hz);
      if(j<m&&i<n&&(!include||include(i,j))) {
        const a=j*(n+1)+i,c=a+n+1;
        if(side>0)index.push(a,c,a+1,a+1,c,c+1);
        else index.push(a,a+1,c,a+1,c+1,c);
      }
    }
    const g=new THREE.BufferGeometry().setIndex(index);
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    b.add(key,basePart(g),M(0,0,0),color);
  }
  function block(p:V,w:number,h:number,l:number,col:number,roll=0,pitch=0,yaw=0) {
    b.add('paint',P.box,M(p.x,p.y,p.z-hz,yaw,w,h,l,pitch,roll),col);
  }
  function wire(a:V,c:V,width:number,col:number,height=width) {
    const dir=c.clone().sub(a);
    if(dir.lengthSq()<1e-10)return;
    const rot=new THREE.Quaternion().setFromUnitVectors(Y,dir.clone().normalize());
    b.add('paint',P.box,new THREE.Matrix4().compose(rel(a).lerp(rel(c),.5),rot,new THREE.Vector3(width,dir.length()+width*.36,height)),col);
  }
  function stroke(sample:(t:number)=>V,n:number,w:number,c:number,h=w) {
    let prev=sample(0);
    for(let i=1;i<=n;i++){
      const p=sample(i/n);wire(prev,p,w,c,h);prev=p;
    }
  }
  function cylinder(p:V,axis:V,d:number,len:number,c:number,key='paint',group=b,ring=false) {
    const q=new THREE.Quaternion().setFromUnitVectors(Y,axis.clone().normalize());
    const scale=ring?new THREE.Vector3().setScalar(d*.5):new THREE.Vector3(d,len,d);
    group.add(key,ring?rimRing:d<.07?P.cyl:rim,new THREE.Matrix4().compose(rel(p),q,scale),c);
  }
  return {patch,block,wire,stroke,cylinder,rel};
}

export type RapitParts=ReturnType<typeof rapitParts>;
/** Offset on the true local normal so the wiper and seals stay flush even in profile. */
export function onFace(side:number,u:number,y:number,d:number) {
  const du=rapitPoint(side,u+.0001,y).sub(rapitPoint(side,u-.0001,y));
  const dy=rapitPoint(side,u,y+.0001).sub(rapitPoint(side,u,y-.0001));
  return rapitPoint(side,u,y).addScaledVector(dy.cross(du).normalize(),side*d);
}
