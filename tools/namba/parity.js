// Compare the same WebGL framebuffer with all tie faces and the
// equipment on top of the hall, then with normal culling restored.
// Only call this on the frozen samples, never on a live game.
async (bands=false)=>{
 const c=__densha,r=c.renderer,gl=r.getContext(),cam=c.camera;
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const full=new Uint8Array(w*h*4),normal=new Uint8Array(w*h*4);
 const selected=[];
 c.scene.traverse(o=>{
   const rail=o.isMesh&&!o.isInstancedMesh&&Object.hasOwn(o,'onBeforeRender')&&o.geometry.index&&
       o.geometry.attributes.color&&(o.material.name==='running-rails'||o.material.isMeshLambertMaterial);
   if(bands?rail:(o.name==='nmb-long-ties'||o.name==='nmb-JR-ties'||
     /^North_(Shell|Detail)_NM_(Cooler|PlantEnd|MotorB?)$/.test(o.name))){
     selected.push({o,before:o.onBeforeRender,after:o.onAfterRender,count:o.count,index:o.geometry.index,range:{...o.geometry.drawRange}});
   }
 });
 function frame(dst){
   window.nambaRender.call(r,c.scene,cam);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dst);
   return {triangles:r.info.render.triangles,calls:r.info.render.calls};
 }
 let unculled;
 try{
   for(const {o} of selected)o.onBeforeRender=o.onAfterRender=()=>{};
   unculled=frame(full);
 }finally{
   for(const {o,before,after} of selected){o.onBeforeRender=before;o.onAfterRender=after}
 }
 const culled=frame(normal);
 let pixels=0,maximum=0,total=0;
 const bounds=[w,h,-1,-1];
 for(let i=0;i<full.length;i+=4){
   let diff=0;
   for(let k=0;k<4;k++)diff=Math.max(diff,Math.abs(full[i+k]-normal[i+k]));
   if(!diff)continue;
   pixels++;maximum=Math.max(maximum,diff);total+=diff;
   const x=(i/4)%w,y=h-1-Math.floor(i/4/w);
   bounds[0]=Math.min(x,bounds[0]);bounds[2]=Math.max(x,bounds[2]);
   bounds[1]=Math.min(y,bounds[1]);bounds[3]=Math.max(y,bounds[3]);
 }
 if(gl.isContextLost()||!selected.length)throw Error('invalid comparison');
 for(const {o,count,index,range} of selected){
   if(o.count!==count||o.geometry.index!==index||
      o.geometry.drawRange.start!==range.start||o.geometry.drawRange.count!==range.count)throw Error('state leaked '+o.name);
 }
 return {px:[w,h],bands,meshes:selected.length,unculled,culled,pixels,maximum,total,bounds};
}
