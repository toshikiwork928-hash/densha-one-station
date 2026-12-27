async ({ratio,filter})=>{
 const c=__densha,r=c.renderer,cam=c.camera,gl=r.getContext();
 const {nambaFrame}=await import('/src/world/namba-frame.ts');
 const n=nambaFrame(c),tr=n.track;
 const v=a=>a.toArray().map(x=>+x.toFixed(5));
 const defs=[
 // Canonical north line metres, across, height above track. These are
 // supplementary inspection views. No rewriting the train position.
 ['capital',[9813,17.23,3.3],[9770,18,2.1],42],
 ['nose',[9754,13.7,6.4],[9797,16.5,2.6],44],
 ['rails',[9743,18,3.1],[9680,14,.91],38],
 ['frog',[9652,5.8,3.3],[9607,1.6,1.55],39],
 ['fanplan',[9500,-28,97],[9700,10,0],54],
 ['roofpark',[9867,-60,110],[9692,-103,19],59],
 ['plan',[9710,-100,289],[9709,-100,5],59],
 ['parkseast',[9662,55,32],[9720,-91,22],60],
 ['gardenrail',[9692,-17,3.4],[9634,-55,9],51],
 ['cinemawall',[9514,26,37],[9605,-74,22],58],
 ['shikitsu',[9374,63,126],[9256,-49,4],64],
 ['street',[9217,-15,-12],[9278,-27,-5],59],
 ['junction',[9228,87,85],[9091,1,7],56],
 ['flyover',[9164,3.5,4.6],[9087,8,5.3],54],
 ['kizu',[8874,5,100],[8753,-29,-8],56],
 ['ebisuground',[8906,-13,33],[8794,50,0],54],
 ['jrwest',[8564,-82,21],[8524,4,-6],50],
 ['jreast',[8589,165,70],[8529,29,-6],56],
 ['roof',[8663,53,95],[8532,6,0],54],
 ['stationedge',[8637,-6,3.2],[8580,-2,2.6],51],
 ['stationstreet',[8465,-37,-12.5],[8524,-9,-8],57],
 ];
 c.actions.cycleCamera(); c.actions.cycleCamera();
 window.tick();
 r.setPixelRatio(ratio);r.setSize(innerWidth,innerHeight,false);
 const render=r.render; // normal drive harness suppresses frames in between samples
 const call=window.nambaRender;
 const draws=new Set();
 const draw=r.renderBufferDirect;
 r.renderBufferDirect=function(camera,scene,g,m,o,...args){
   if(camera===cam)for(let p=o;p;p=p.parent){
    if(p.name&&/^(NM_|Namba|nmb-|station-hall|running-rails|North_)/.test(p.name))draws.add(p.name)
   }
   return draw.call(this,camera,scene,g,m,o,...args)
 };
 window.fixedNamba=i=>{
   const [name,eye,aim,fov]=defs[i];
   cam.position.copy(tr.at(...eye));cam.lookAt(tr.at(...aim));cam.fov=fov;
   cam.near=.095;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   c.events.emit('frame',{time:0,dt:0,state:c.state.state});
   for(const o of c.scene.children)if(o.name==='cab')o.visible=false;
   draws.clear();
   call.call(r,c.scene,cam);
   gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   return {name,eye:v(cam.position),direction:v(cam.getWorldDirection(cam.position.clone())),aim:v(tr.at(...aim)),fov,
     api:{calls:r.info.render.calls,triangles:r.info.render.triangles},draws:[...draws],image:r.domElement.toDataURL().split(',')[1]};
 };
 return defs.map(([name],i)=>[i,name,9]).filter(a=>!filter||filter.split(',').includes(a[1]));
}
