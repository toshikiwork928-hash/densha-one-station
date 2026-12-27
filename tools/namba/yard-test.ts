// Cross the actual ballast geometry between sleepers. The exposed
// concrete strips outside the fan and the tapered ends are intentional.
import assert from 'node:assert/strict';
import {Vector3,type Mesh,type MeshLambertMaterial} from 'three';
import {trackSpan} from '../../src/route/service';
import {namba} from '../../src/route/routes/namba';
import type {GameContext} from '../../src/core/context';

export function yardTest(canonical:GameContext) {
  const strip=canonical.scene.getObjectByName('nmb-yard-ballast') as Mesh;
  assert(strip?.isMesh&&strip.receiveShadow);
  const material=strip.material as MeshLambertMaterial;
  assert(material.map&&material.customProgramCacheKey().includes('namba-stone'));
  const {attributes:{position,uv,color},index}=strip.geometry;
  assert(index&&position.count===uv.count&&position.count===color.count);
  const pts=Array.from({length:position.count},(_,k)=>
    new Vector3().fromBufferAttribute(position,k).applyMatrix4(strip.matrixWorld));
  const step=2,from=9300,to=9788,n=(to-from)/step+1;
  const width=position.count/n;
  assert(Number.isInteger(width)&&width>=8&&index.count===(n-1)*(width-1)*6);
  const edges=new Map<number,number>();
  const faces:number[][][]=Array.from({length:n-1},()=>[]);
  for(let j=0;j<index.count;j+=3){
    const ids=[0,1,2].map(k=>index.getX(j+k));
    const [a,b,d]=ids.map(k=>pts[k]);
    assert((b.z-a.z)*(d.x-a.x)-(b.x-a.x)*(d.z-a.z)>0,'reversed or folded face');
    const row=Math.floor(Math.min(...ids)/width);
    assert(Math.floor(Math.max(...ids)/width)===row+1);
    faces[row].push(ids);
    for(let i=0;i<3;i++){
      const p=ids[i],q=ids[(i+1)%3];
      const key=Math.min(p,q)*pts.length+Math.max(p,q);
      edges.set(key,(edges.get(key)??0)+1);
    }
  }
  let outer=0;
  for(const [key,count] of edges){
    assert(count===1||count===2);
    if(count===2)continue;
    const a=Math.floor(key/pts.length),b=key%pts.length;
    assert(b<width||a>=pts.length-width||
      (a%width===b%width&&(a%width===0||a%width===width-1)),'open interior seam');
    outer++;
  }
  assert(outer===2*(n+width-2));
  let low=Infinity,high=-Infinity,shoulder=Infinity,cuts=0,area=0;
  // Four cuts in each 2 m span. Use line-plane crossings of installed
  // faces, independent of the original position buffer's vertex order.
  for(let row=1;row<n-2;row++)for(let i=0;i<4;i++){
    const s=from+row*step+.173+i*.5;
    const t=canonical.track.trackAt(s);
    const [left,right]=trackSpan(namba,s);
    const spans:number[][]=[];
    const axis=(a:Vector3)=>(a.x-t.x)*t.rz-(a.z-t.z)*t.rx;
    for(const tri of faces[row]){
      const section:number[]=[];
      for(let j=0;j<3;j++){
        const a=pts[tri[j]],b=pts[tri[(j+1)%3]],p=axis(a),q=axis(b);
        if((p>0)===(q>0))continue;
        const f=p/(p-q);
        const l=(a.x+(b.x-a.x)*f-t.x)*t.rx+(a.z+(b.z-a.z)*f-t.z)*t.rz;
        section.push(l);
        if(l>=left-.7&&l<=right+.7){
          const y=a.y+(b.y-a.y)*f-t.y;
          low=Math.min(low,y);high=Math.max(high,y);
        }
      }
      if(section.length)spans.push(section.sort((a,b)=>a-b));
    }
    spans.sort((a,b)=>a[0]-b[0]);
    for(let k=1;k<spans.length;k++)assert(Math.abs(spans[k][0]-spans[k-1][1])<.001,'gap or overlap');
    const a=spans[0][0],b=spans.at(-1)![1];
    shoulder=Math.min(shoulder,left-a,b-right);
    area+=.5*(b-a);
    cuts++;
  }
  assert(low>.02&&high<.215&&shoulder>.7,JSON.stringify({low,high,shoulder}));
  return {faces:index.count/3,outer,cuts,low,high,shoulder,area};
}
