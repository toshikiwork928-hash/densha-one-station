// Control areas on the two sides of the new work, before view culling.
// Keep the triangle sequence inside a draw, including repeated triangles.
// ChunkedBatch creates a chunk on its first write. A new shadow can reorder
// two whole chunks, so compare the complete sorted list of draw signatures.
import { Matrix4,Sphere,Vector3,Color } from 'three';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

export function outer(c,canonical) {
  const radius=650;
  const traced=new Set((process.env.OUTER_TRACE||'').split(',').filter(Boolean));
  const regions=[2400,9300].map(s=>({s,t:canonical.track.trackAt(s),rows:new Map()}));
  const centre=new Vector3(),sphere=new Sphere(),matrix=new Matrix4(),tint=new Color();
  const a=new Vector3(),b=new Vector3(),d=new Vector3();
  const values=new Float32Array(3*11+3);
  const bytes=Buffer.from(values.buffer);
  const r2=radius**2;
  const dist=(v,t)=>(v.x-t.x)**2+(v.z-t.z)**2;
  c.scene.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes.position)return;
    const g=o.geometry,idx=g.index;
    const {position:pos,color,normal,uv}=g.attributes;
    const role=o.userData.qaLayer??o.userData.qaPair??'other';
    const type=o.isBatchedMesh?'batched':o.isInstancedMesh?'instanced':'mesh';
    const key=role+'/'+o.name+'/'+type;
    const owner=JSON.stringify([o.parent?.parent?.name,o.parent?.name]);
    const count=o.isBatchedMesh?o._instanceInfo.length:o.isInstancedMesh?o.count:1;
    if(!o.isBatchedMesh&&!g.boundingSphere)g.computeBoundingSphere();
    function fill(i:number,j:number){
      values[i]=color?color.getX(j):1;
      values[i+1]=color?color.getY(j):1;
      values[i+2]=color?color.getZ(j):1;
      values[i+3]=normal?normal.getX(j):0;
      values[i+4]=normal?normal.getY(j):0;
      values[i+5]=normal?normal.getZ(j):0;
      values[i+6]=uv?uv.getX(j):0;
      values[i+7]=uv?uv.getY(j):0;
    }
    for(let i=0;i<count;i++){
      let start=0,end=idx?.count??pos.count;
      if(o.isBatchedMesh){
        if(!o._instanceInfo[i].active)continue;
        const id=o.getGeometryIdAt(i),range=o.getGeometryRangeAt(id);
        start=idx?range.indexStart:range.vertexStart;
        end=start+(idx?range.indexCount:range.vertexCount);
        o.getBoundingSphereAt(id,sphere);
      }else sphere.copy(g.boundingSphere);
      if(o.isInstancedMesh||o.isBatchedMesh){
        o.getMatrixAt(i,matrix);
        matrix.premultiply(o.matrixWorld);
      }else matrix.copy(o.matrixWorld);
      centre.copy(sphere.center).applyMatrix4(matrix);
      const reach=(radius+sphere.radius*matrix.getMaxScaleOnAxis())**2;
      if(dist(centre,regions[0].t)>reach&&dist(centre,regions[1].t)>reach)continue;
      tint.setRGB(1,1,1);
      if(o.instanceColor||o.isBatchedMesh&&o._colorsTexture)o.getColorAt(i,tint);
      values[33]=tint.r;values[34]=tint.g;values[35]=tint.b;
      for(let k=start;k+2<end;k+=3){
        const x=idx?idx.getX(k):k,y=idx?idx.getX(k+1):k+1,z=idx?idx.getX(k+2):k+2;
        a.fromBufferAttribute(pos,x).applyMatrix4(matrix);
        const region=dist(a,regions[0].t)<=r2?regions[0]:dist(a,regions[1].t)<=r2?regions[1]:null;
        if(!region)continue;
        b.fromBufferAttribute(pos,y).applyMatrix4(matrix);d.fromBufferAttribute(pos,z).applyMatrix4(matrix);
        if(dist(b,region.t)>r2||dist(d,region.t)>r2)continue;
        a.toArray(values,0); b.toArray(values,3); d.toArray(values,6);
        fill(9,x); fill(17,y); fill(25,z);
        let group=region.rows.get(key);
        if(!group)region.rows.set(key,group=new Map());
        let entry=group.get(o);
        if(!entry)group.set(o,entry={tris:0,all:createHash('sha256').update(owner),xyz:createHash('sha256')});
        if(traced.has(key)){
          if(!entry.trace)entry.trace=[];
          entry.trace.push([o.parent?.parent?.name,o.parent?.name,bytes.toString('base64')]);
        }
        entry.tris++;
        entry.xyz.update(bytes.subarray(0,36));
        entry.all.update(bytes);
      }
    }
  });
  return regions.map(({s,t,rows})=>{
    const summary=[...rows].map(([key,group])=>{
      const draws=[...group.values()];
      const digest=(kind:string)=>createHash('sha256')
        .update(JSON.stringify(draws.map(d=>[d.tris,d[kind].digest('hex')]).sort())).digest('hex');
      return [key,draws.reduce((sum,r)=>sum+r.tris,0),digest('xyz'),digest('all'),draws.length];
    }).sort();
    const closest=Math.min(...Array.from({length:8440-3210+1},(_,i)=>Math.sqrt(dist(t,canonical.track.trackAt(3210+i)))));
    const total=summary.reduce((p,row)=>p+row[1],0);
    assert(total>100000&&closest>radius,JSON.stringify({s,total,radius,closest}));
    console.log('outer',s,total,summary.length,'axis',closest);
    const trace=traced.size?Object.fromEntries([...rows].filter(([k])=>traced.has(k))
      .map(([k,group])=>[k,[...group.values()].flatMap(e=>e.trace)])):undefined;
    return {s,x:t.x,z:t.z,radius,total,closest,summary,trace};
  });
}
