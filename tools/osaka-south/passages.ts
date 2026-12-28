// Use emitted street polylines, not the survey inputs. A clear volume by
// itself also passes when the road is completely missing.
import { Matrix4, Vector3 } from 'three';

export function passages(c,canonical,paths){
  const loc=globalThis.osakaLocation;
  const windows=[5293,6550,7650].map(s=>({s,road:[],beams:[]}));
  type Point={x:number,y:number,z:number};
  const mid=(points:Point[],l:number)=>{
    for(let i=1;i<points.length;i++){
      const [s0,u]=loc(points[i-1]),[s1,v]=loc(points[i]);
      if((l-u)*(l-v)<=0&&Math.abs(v-u)>.00001)return s0+(s1-s0)*(l-u)/(v-u);
    }
  };
  const near=(p:Point,row)=>{
    let diff=Infinity,joint=Infinity;
    const gap=(q:Point)=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);
    for(const test of paths){
      if(row===test||test.width<7||test.points.length<2)continue;
      diff=Math.min(diff,gap(test.points[0]),gap(test.points.at(-1)));
      // stabilizeGroundStreets may add a short spur past the original
      // endpoint to reach the street on the western side. Require an
      // actual shared vertex, retaining the end distance separately.
      for(const q of test.points)joint=Math.min(joint,gap(q));
    }
    return {end:+diff.toFixed(5),joint:+joint.toFixed(5)};
  };
  for(const row of paths){
    const points=row.points;
    if(row.width<7||points.length<2||points[0].y>1)continue;
    const a=loc(points[0]),b=loc(points.at(-1));
    if(Math.min(a[1],b[1])>-5||Math.max(a[1],b[1])<20)continue;
    const site=windows.find(p=>Math.max(Math.abs(p.s-a[0]),Math.abs(p.s-b[0]))<17);
    if(!site)continue;
    const support=[near(points[0],row),near(points.at(-1),row)];
    const trace=[-5,0,6,12,18,20].map(l=>mid(points,l));
    site.road.push({a,b,support,trace,width:row.width});
  }
  c.scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.name!=='North_Shell_Girder')return;
    const transform=new Matrix4();
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,transform);
      transform.premultiply(mesh.matrixWorld);
      const p=new Vector3().setFromMatrixPosition(transform);
      const [s,l]=loc(p),site=windows.find(t=>Math.abs(s-t.s)<18);
      if(!site)continue;
      const ends=[min.z,max.z].map(z=>new Vector3(0,max.y,z).applyMatrix4(transform));
      const gap=canonical.track.trackAt(s).y-p.y;
      site.beams.push({s,l,ends:ends.map(q=>loc(q)),depth:+gap.toFixed(4),
        top:+ends[0].y.toFixed(4),low:+new Vector3(0,min.y,0).applyMatrix4(transform).y.toFixed(4)});
    }
  });
  return windows;
}
