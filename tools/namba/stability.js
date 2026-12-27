// Re-render the actual station2 view, without ticking the train, camera
// controller, sun, weather or LOD. The same six projected half-roofs can
// also be checked on the public build, which had one broad hall.
async () => {
  const c=window.__densha, r=c.renderer, gl=r.getContext(), cam=c.camera;
  const {sectionFrame}=await import('/src/world/section-frame.ts');
  const {namba}=await import('/src/route/routes/namba.ts');
  const {mapL,mapS}=sectionFrame(namba,c.route);
  const platform=c.route.stations.find(o=>o.name==='新今宮').platform;
  const sc=(platform.from+platform.to)/2;
  const group=c.scene.getObjectByName('station-hall-新今宮');
  const origin=cam.position.clone(), rot=cam.quaternion.clone();
  const right=origin.clone().set(1,0,0).applyQuaternion(rot);
  const t=c.state.t, s=c.state.train.s;
  const {width:w,height:h}=r.domElement;
  const metresPerPixel=2*135*Math.tan(cam.fov*Math.PI/360)/h;
  const step=metresPerPixel*.09;
  const p=origin.clone(), m=cam.matrix.clone();
  const centres=[];
  group.traverseVisible(o=>{
    if(!o.isInstancedMesh || o.name!=='North_Shell_NM_Cover')return;
    for(let j=0;j<o.count;j++){
      o.getMatrixAt(j,m);
      centres.push(p.clone().setFromMatrixPosition(m).applyMatrix4(o.matrixWorld));
    }
  });
  const layer=[];
  const world=(a,l,z)=>p.set(mapL(l),z,sc-mapS(a)).applyMatrix4(group.matrixWorld);
  for(const [a,l,width] of [[8415,-4.08,4.56],[8415,9.2,6.76],[8404.6,22.48,4.56]]){
    if(centres.length){
      for(let j=0;j<12;j++){
        const goal=world(a+(j+.5)*10.4,l,0);
        if(!centres.some(pos=>pos.distanceTo(goal)<.002))throw Error('missing cover '+[a,l,j]);
      }
    }
    for(const sign of [-1,1]){
      const b=a+124.8, edge=l+sign*width/2;
      layer.push([[a,l,5.18],[b,l,5.18],[b,edge,5.579],[a,edge,5.579]].map(v=>world(...v).clone()));
    }
  }
  const order=(a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
                     b.material.id-a.material.id||b.z-a.z||b.id-a.id;
  const frames=[];
  function capture(i,name){
    cam.position.copy(origin).addScaledVector(right,step*i);
    cam.updateMatrixWorld(true);
    window.nambaRender.call(r,c.scene,cam);
    gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    const patches=layer.map(poly=>poly.map(v=>{
      const q=v.clone().project(cam);
      return [(1+q.x)*w/2,(1-q.y)*h/2,q.z];
    }));
    const marks=window.shotLocation(cam);
    if(gl.isContextLost()||c.state.t!==t||c.state.train.s!==s||!rot.equals(cam.quaternion)||
       marks.realMode!==3)throw Error('unstable station pose');
    frames.push({name,offset:step*i,eye:cam.position.toArray(),rotation:rot.toArray(),
                 direction:cam.getWorldDirection(p).toArray(),...marks,patches,
                 image:r.domElement.toDataURL('image/png').split(',')[1]});
  }
  try{
    for(let i=-3;i<=3;i++)capture(i,'move'+(i+3));
    // Reverse the opaque tie-breakers, leaving layers & transparency alone.
    r.setOpaqueSort(order);
    capture(0,'reverse');
  }finally{
    r.setOpaqueSort(null);
    cam.position.copy(origin);
    cam.updateMatrixWorld(true);
  }
  capture(0,'repeat');
  // A narrow steel member passes in front of the roof. Preserve the
  // nine original views and isolate that foreground separately, using
  // the same train state, projection, opaque order and pixel offsets.
  if(centres.length){
    const foreground=[];
    c.scene.traverseVisible(o=>{if(o.name?.startsWith('catenary-'))foreground.push(o)});
    if(!foreground.length)throw Error('no catenary');
    try{
      for(const o of foreground)o.visible=false;
      for(let i=-3;i<=3;i++)capture(i,'clear'+(i+3));
    }finally{
      for(const o of foreground)o.visible=true;
      cam.position.copy(origin);
      cam.updateMatrixWorld(true);
    }
  }
  return {t,s,px:[w,h],fov:cam.fov,step,metresPerPixel,covers:centres.length,frames};
}
