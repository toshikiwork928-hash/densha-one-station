async function inspect(){
 const ctx=window.__densha;
 const {runningLines}=await import('/src/debug/clearance.ts');
 const lines=runningLines(ctx),track=ctx.track,grid=new Map();
 const hash=(x,z)=>Math.floor(x/5)*100000+Math.floor(z/5);
 for(const line of lines){
  for(let s=line.from;s<=line.to+1;s++){
   const q=Math.min(s,line.to),p=track.at(q,line.lat(q),.38);
   // 1 m chainage. Expand the candidate grid by >2.4 m on both sides.
   for(let i=Math.floor((p.x-3)/5);i<=Math.floor((p.x+3)/5);i++)
   for(let j=Math.floor((p.z-3)/5);j<=Math.floor((p.z+3)/5);j++){
    const k=i*100000+j;
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push({x:p.x,y:p.y,z:p.z,line,s:q});
   }
  }
 }
 const result={},hits=[],badges=new Set();
 let tested=0,instances=0;
 const banks=[],bridges=[],shoes=[],piers=[],trusses=[];
 const axis=track.trackAt(1780),o0=track.at(1780,0,0);
 const toLocal=p=>[(p.x-o0.x)*axis.rx+(p.z-o0.z)*axis.rz,p.y,1780+(p.x-o0.x)*axis.rz-(p.z-o0.z)*axis.rx];
 const rHits=[];
 // Traverse the decoded geometry, including the low shell and fine hardware.
 const roadPoints=window.rQA,roadMap=new Map();
 for(const [points,width] of roadPoints)for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
   const n=Math.ceil(Math.hypot(dx,dz)/2);
   for(let j=0;j<=n;j++){
    const u=j/n,p={x:a.x+u*dx,z:a.z+u*dz,y:a.y+(b.y-a.y)*u,r:width*.5};
    for(let x=Math.floor((p.x-4)/5);x<=Math.floor((p.x+4)/5);x++)
    for(let z=Math.floor((p.z-4)/5);z<=Math.floor((p.z+4)/5);z++){
     const k=x*100000+z;if(!roadMap.has(k))roadMap.set(k,[]);roadMap.get(k).push(p);
    }
   }
 }
 ctx.scene.updateMatrixWorld(true);
 ctx.scene.traverse(o=>{
  if(!o.isMesh||!(/^(South_|(Detail|Shell)_(Rail|Verge)|station-bench-|scenery-tex$)/.test(o.name)))return;
  const m=o.matrixWorld.clone(),p=ctx.camera.position.clone(),pos=o.geometry.attributes.position;
  const stats=result[o.name]??={vertices:0,count:0,inside:0};
  for(let index=0;index<(o.isBatchedMesh?o.instanceCount:o.count??1);index++){
   o.getMatrixAt(index,m);m.premultiply(o.matrixWorld);
   const r=o.isBatchedMesh?o.getGeometryRangeAt(o.getGeometryIdAt(index)):{vertexStart:0,vertexCount:pos.count};
   stats.count++;instances++;
   let blocked=false;
   const record=({South_Shell_Warren:trusses,South_Shell_LocalBridge:bridges,South_Shell_Levee:banks,South_Shell_Shoe:shoes,South_Shell_Ashlar:piers,South_Shell_Brick:piers})[o.name];
   const min=[Infinity,Infinity,Infinity],max=min.map(x=>-x);
   if(record)record.push({name:o.name,min,max});
   for(let v=r.vertexStart;v<r.vertexStart+r.vertexCount;v++){
    p.fromBufferAttribute(pos,v).applyMatrix4(m);
    if(!Number.isFinite(p.x+p.y+p.z))throw Error('invalid '+o.name);
    stats.vertices++;tested++;
    if(record)toLocal(p).forEach((a,i)=>{min[i]=Math.min(a,min[i]);max[i]=Math.max(a,max[i])});
    if(!blocked && p.y>.21 && p.y<3.95 && !o.name.endsWith('LocalBridge')){
      for(const q of roadMap.get(hash(p.x,p.z))||[]){
       if(Math.hypot(q.x-p.x,q.z-p.z)<q.r-.1&&p.y>q.y+.12&&p.y<q.y+3.74){
        rHits.push([o.name,index,p.x,p.y,p.z,q]);blocked=true;break;
       }
      }
    }
    const cells=grid.get(hash(p.x,p.z));
    if(!cells)continue;
    for(const a of cells){
     if(p.y<a.y-.01||p.y>a.y+4.56||Math.abs(p.x-a.x)>2.3||Math.abs(p.z-a.z)>2.3)continue;
     const t=track.trackAt(a.s);
     const ds=(p.x-t.x)*t.rz-(p.z-t.z)*t.rx;
     if(Math.abs(ds)>.8)continue;
     const s=a.s+ds;
     if(s<a.line.from||s>a.line.to)continue;
     const q=track.trackAt(s),h=p.y-q.y-.38;
     const d=Math.abs((p.x-q.x)*q.rx+(p.z-q.z)*q.rz-a.line.lat(s));
     if(d>=(h<.05?0:h<.4?1.25:h<1.15?1.55:h<=4.5?1.9:0))continue;
     stats.inside++;
     const key=o.name+'-'+a.line.id+'-'+Math.round(s);
     if(!badges.has(key))hits.push({name:o.name,line:a.line.id,s,d,h});
     badges.add(key);break;
    }
   }
  }
 });
 const samples=await (await import('/src/debug/clearance.ts')).checkClearance(ctx,{step:.4});
 const rails=trusses.map(t=>Math.min(...[0,4].map(x=>Math.min(Math.abs(t.min[0]-x),Math.abs(t.max[0]-x)))));
 const road=bridges.map(t=>Math.min(...[0,4].map(x=>Math.min(Math.abs(t.min[0]-x),Math.abs(t.max[0]-x)))));
 const bearing=shoes.map(t=>Math.abs(t.max[1]+(t.min[0]<-6||t.min[0]>8?2.098:2.9)));
 const structure={banks,bridges,shoes,piers,trusses,rails,road,bearing};
 return {route:ctx.route.id,tested,instances,hits,result,samples,structure,roads:roadPoints.length,rHits};
}
module.exports=inspect;
