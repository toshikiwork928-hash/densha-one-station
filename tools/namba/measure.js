// Render exactly the last sampled pose. Do not tick the model or camera.
// The first pass attributes submitted triangles. The remaining passes
// use the original WebGL methods, including the same light/shadow pass.
async ({samples,warmup})=>{
 const c=window.__densha,r=c.renderer,gl=r.getContext(),cam=c.camera;
 const render=window.nambaRender,draw=window.nambaDraw;
 const previous=r.renderBufferDirect;
 const eye=cam.position.toArray(),rot=cam.quaternion.toArray(),s=c.state.train.s,t=c.state.t;
 const px=new Uint8Array(4);
 const entries={};
 function frame(){
   const start=performance.now();
   render.call(r,c.scene,cam);
   const finish=performance.now();
   gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
   return {submit:finish-start,ms:performance.now()-start,
       calls:r.info.render.calls,triangles:r.info.render.triangles};
 }
 const times=[];
 let total;
 try{
   r.renderBufferDirect=function(camera,scene,g,m,o,...args){
     const count=r.info.render.triangles;
     const result=draw.call(this,camera,scene,g,m,o,...args);
     if(camera===cam){
       let name='';
       for(let p=o;p;p=p.parent){
         if(p.name)name=name?name+' / '+p.name:p.name;
         if(name.length>93)break;
       }
       name=name||m.name||o.type;
       const profile=entries[name]??={calls:0,triangles:0};
       profile.calls++;
       profile.triangles+=r.info.render.triangles-count;
     }
     return result;
   };
   total=frame();
   r.renderBufferDirect=draw;
   for(let i=0;i<warmup;i++)frame();
   for(let i=0;i<samples;i++)times.push(frame());
 }finally{r.renderBufferDirect=previous}
 if(gl.isContextLost()||s!==c.state.train.s||t!==c.state.t||
   cam.position.toArray().some((x,i)=>x!==eye[i])||cam.quaternion.toArray().some((x,i)=>x!==rot[i]))
    throw Error('frozen measurement moved or lost its context');
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 return {eye,rot,s,t,renderer,px:[r.domElement.width,r.domElement.height],
         total,entries,times,warmup};
}
