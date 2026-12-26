import {offline} from './offline';
import {loadNorth,finishNorth} from '../../src/world/north/field';
import {EventBus} from '../../src/core/events';
import {InstancedMesh,Matrix4} from 'three';
import assert from 'node:assert/strict';
import {Mesh, MeshBasicMaterial, Scene,Vector3,Box3,Triangle} from 'three';
import { ROUTES } from '../../src/route';
import { buildTrack } from '../../src/route/track';
import { trackSpan,islandOffset } from '../../src/route/service';
import { loadOsmFor,osmFor } from '../../src/world/osm-town';
import { buildRoadCollisionIndex } from '../../src/world/road-collision';
import { ChunkedBatch } from '../../src/world/batch';
import { buildViaducts } from '../../src/world/viaducts';
import { getTerrain } from '../../src/world/terrain';
import type { GameContext } from '../../src/core/context';

offline();
let count=0;
for(const route of Object.values(ROUTES)){
  const mark=route.coastalLandmarks?.find(m=>m.label==='大和川橋梁');
  if(!mark)continue;
  await loadOsmFor(route);
  const track=buildTrack(route),scene=new Scene(),ctx={route,track,scene,events:new EventBus()} as GameContext;
  await loadNorth(ctx,!!process.env.LITE);
  const t=getTerrain(ctx),data=osmFor(route)!;
  const axes=route.tracks.map(l=>l+islandOffset(route,l,mark.s));
  const batch=new ChunkedBatch(300,new Set(),false);
  const gap=(s:number,l:number)=>{
    const [a,b]=trackSpan(route,Math.round(s/10)*10,30);
    return Math.max(a-l,l-b);
  };
  buildViaducts(ctx,data.highways??[],batch,{
    ground:s=>t.dryY(s),gap,nearLine:()=>false,inReserved:()=>false,underNear:()=>false,
    streets:buildRoadCollisionIndex(data.roads)
  });
  batch.build({body:new MeshBasicMaterial()},scene);
  finishNorth(ctx);
  let soffits=0;
  const p=track.trackAt(mark.s), tri=new Triangle();
  let bottom=Infinity,overlap=0,inside=0;
  // Conservative prism includes Warren shoes, top plates, handrails and both portal bracings.
  for(const l of axes){
    const bound=new Box3(new Vector3(l-3.05,-2,-40.6),new Vector3(l+3.05,40,40.6));
    scene.traverse(o=>{
      if(!(o instanceof Mesh))return;
      const pos=o.geometry.attributes.position,idx=o.geometry.index;
      const mat=new Matrix4();
      if(o instanceof InstancedMesh)soffits+=o.count;
      for(let n=0;n<(o instanceof InstancedMesh?o.count:1);n++){
      if(o instanceof InstancedMesh)o.getMatrixAt(n,mat);
      for(let i=0;i<(idx?.count??pos.count);i+=3){
        let j=i;
        for(const a of [tri.a,tri.b,tri.c]){
          a.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(mat);j++;
          const x=a.x-p.x,z=a.z-p.z;
          a.set(x*p.rx+z*p.rz,a.y-p.y,x*p.rz-z*p.rx);
        }
        if(!bound.intersectsTriangle(tri))continue;
        overlap++;
        const low=Math.min(tri.a.y,tri.b.y,tri.c.y);
        bottom=Math.min(low,bottom);
        if(low<9.65)inside++;
      }
      }
    });
  }
  console.log(route.id,overlap,inside,bottom.toFixed(3),(bottom-9.65).toFixed(3));
  assert(overlap>0 && soffits>0);
  if(!process.env.BASELINE)assert(bottom>=10.65);
  count++;
}
assert.equal(count,8);
