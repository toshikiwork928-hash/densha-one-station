// Browser-only verification of the final, decoded GLB positions, including
// instancing on the selected route. Use the game's own running lines.
const {chromium}=require('playwright'),fs=require('node:fs');
const [port,out,quality,...routes]=process.argv.slice(2);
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
 ctx.scene.updateMatrixWorld(true);
 ctx.scene.traverse(o=>{
  if(!o.isMesh||!(/^(South_|station-bench-|scenery-tex$)/.test(o.name)))return;
  const m=o.matrixWorld.clone(),p=ctx.camera.position.clone(),pos=o.geometry.attributes.position;
  const stats=result[o.name]??={vertices:0,count:0,inside:0};
  for(let index=0;index<(o.isBatchedMesh?o.instanceCount:o.count??1);index++){
   o.getMatrixAt(index,m);m.premultiply(o.matrixWorld);
   const r=o.isBatchedMesh?o.getGeometryRangeAt(o.getGeometryIdAt(index)):{vertexStart:0,vertexCount:pos.count};
   stats.count++;instances++;
   for(let v=r.vertexStart;v<r.vertexStart+r.vertexCount;v++){
    p.fromBufferAttribute(pos,v).applyMatrix4(m);
    if(!Number.isFinite(p.x+p.y+p.z))throw Error('invalid '+o.name);
    stats.vertices++;tested++;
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
 if(!result.South_Shell_Home0&&!result.South_Shell_Joint&&!result.South_Shell_Bore)throw Error('regional asset not loaded');
 const samples=await (await import('/src/debug/clearance.ts')).checkClearance(ctx,{filter:/(South_|station-bench-)/,max:500});
 return {route:ctx.route.id,tested,instances,hits,result,samples};
}
module.exports=inspect;
if(require.main===module)(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{for(const id of routes){
  const page=await b.newPage({viewport:{width:393,height:852}});
  page.on('pageerror',e=>console.error(e.message));
  await page.addInitScript(q=>{
   localStorage.setItem('densha.env.v1',JSON.stringify({quality:q,timeOfDay:'noon',weather:'clear'}));
   const raf=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=f=>f.name==='loop'&&String(f).includes('healthyFrame')?(window.nextFrame=f,0):raf(f);
  },quality);
  console.log('loading',id);
  await page.goto('http://localhost:'+port+'/?inspect=1&route='+id,{timeout:360000});
  await page.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&document.querySelector('.scene-inspector'),null,{timeout:420000});
  const r=await page.evaluate(inspect);
  if(r.route!==id)throw Error(r.route+' instead of '+id);
  fs.writeFileSync(out+'/'+id+'-'+quality+'.json',JSON.stringify(r));
  console.log(id,r.instances,r.tested,r.hits.length,r.samples.tris,r.samples.hits.length);
  await page.close();
 }}finally{await b.close()}
})();
