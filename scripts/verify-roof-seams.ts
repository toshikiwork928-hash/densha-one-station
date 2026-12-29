import assert from 'node:assert/strict';
import type { BufferGeometry } from 'three';
import { buildCommuterCar } from '../src/world/trains/commuter';
import { ROOF_1000 } from '../src/world/trains/c1000-layout';
import { buildNewLiveryCar } from '../src/world/trains/c1000';

type Tri = [number,number,number][];
export function triangles(geometry: BufferGeometry): Tri[] {
  const p=geometry.attributes.position, ix=geometry.index, out:Tri[]=[];
  for(let i=0;i<(ix?.count??p.count);i+=3){
    const tri=[[0,0,0],[0,0,0],[0,0,0]] as Tri;
    for(let k=0;k<3;k++){
      const j=ix?ix.getX(i+k):i+k;
      tri[k]=[p.getX(j),p.getY(j),p.getZ(j)];
    }
    if (Math.max(...tri.map(q=>q[1]))>3.40) out.push(tri);
  }
  return out;
}
/** Cast parallel visibility rays across a side-view Z slice, respecting front faces. */
export function roofVoids(tris: Tri[], z: number, side: number, slope: number, faceSide=1): [number,number][] {
  const intervals:[number,number][]=[];
  for (const t of tris) {
    if (t.every(q=>q[2]<z)||t.every(q=>q[2]>z)) continue;
    const [a,b,c]=t, dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
    const ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
    const nx=dy*ez-dz*ey, ny=dz*ex-dx*ez, projectedNormal=side*nx-slope*ny;
    if (faceSide!==0 ? projectedNormal*faceSide<=1e-10 : Math.abs(projectedNormal)<=1e-10) continue;
    const ps:number[]=[];
    for(let i=0;i<3;i++){
      const p=t[i],q=t[(i+1)%3];
      if ((p[2]-z)*(q[2]-z)<=0 && Math.abs(q[2]-p[2])>1e-10){
        const r=(z-p[2])/(q[2]-p[2]);
        ps.push((p[1]+r*(q[1]-p[1]))+side*slope*(p[0]+r*(q[0]-p[0])));
      }
    }
    if(ps.length>1)intervals.push([Math.min(...ps),Math.max(...ps)]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  const spans:[number,number][]=[];
  for(const [lo,hi] of intervals){
    const p=spans.at(-1);
    if(p&&lo<p[1]+.001)p[1]=Math.max(p[1],hi);
    else spans.push([lo,hi]);
  }
  return spans.slice(1).map(([lo],i)=>[spans[i][1],lo]);
}

if (process.argv.includes('--check')) {
 const results=[];
 for (const kind of ['head','mid','pan'] as const){
  const {shell,paint}=buildNewLiveryCar('1000',kind,19.5,kind==='pan'?[7.0]:[]);
  const a=[...triangles(shell),...triangles(paint)];
  const gaps=[];
  for(const side of [-1,1]) for(const slope of [0,.03,.06,.10,.14,.18,.22,.26,.30,.36,.45]) for(let z=-5.3;z<5.3;z+=.113) {
   for(const [lo,hi] of roofVoids(a,z,side,slope)){
    if (lo>=ROOF_1000-.03&&lo<ROOF_1000+.14+slope&&hi<=ROOF_1000+.19+slope&&hi-lo>.003) gaps.push([side,slope,z,lo,hi]);
   }
  }
  results.push({kind,gaps:gaps.length,maxMM:Math.round(Math.max(0,...gaps.map(g=>g[4]-g[3]))*1000),sample:gaps.slice(0,3)});
 }
 const nose=buildCommuterCar('old','head',19.5,true,[]);
 const noseTris=[...triangles(nose.shell),...triangles(nose.paint)];
 let floatingFlange=0;
 for(const side of [-1,1]) for(const z of [-8.9,-8.7,-8.5,-8.3,-8.1,-7.9])
 for(const slope of [0,.03,.06,.10]){
  if(roofVoids(noseTris,z,side,slope).some(([lo,hi])=>lo>=3.81&&hi<4+slope&&hi-lo>.003))
   floatingFlange++;
 }
 const tapered=[];
 for (const kind of ['head','mid','pan'] as const){
  const body=buildNewLiveryCar('2000',kind,17.5,kind==='pan'?[-5.35,5.35]:[]);
  const tris=[...triangles(body.shell),...triangles(body.paint)];
  let detached=0;
  const half=17.5*.25;
  for(const side of [-1,1])for(const slope of [0,.04,.10,.16,.22,.30,.38])
  for(const end of [-1,1])for(let d=.05;d<=.55;d+=.035){
   const z=17.5*.002+end*(half-d);
   if(roofVoids(tris,z,side,slope).some(([lo,hi])=>lo>=3.79&&hi<4.22+slope&&hi-lo>.003))
    detached++;
  }
  tapered.push({kind,detached});
 }
 console.log(JSON.stringify({results,floatingFlange,tapered}));
 assert.equal(tapered.reduce((n,r)=>n+r.detached,0),0,'2000系クーラーの傾斜端面は屋根に接する');
 assert.equal(floatingFlange,0,'6300系先頭クーラーの取付フランジは屋根に接する');
 assert.equal(results.reduce((n,r)=>n+r.gaps,0),0,'1000系クーラー下の左右屋根シルエットに透過スリット');
}
