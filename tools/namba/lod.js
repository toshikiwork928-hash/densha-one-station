// Run after the last fixed shot. Exercise the real frame listener with
// installed GLBs, without changing the recorded journey or advancing time.
low=>{
  const c=window.__densha, p=c.camera.position, orig=p.clone(), objects=[];
  const tower=['SkyO','Swiss','Nankai','ParkTower','Residence','Centara','Shikitsu','Lantern'];
  const report=[];
  c.scene.traverse(o=>{
    if(o.isInstancedMesh&&o.name.startsWith('North_')&&o.name.includes('_NM_'))objects.push(o);
  });
  const frame=()=>{
    c.camera.updateMatrixWorld(true);
    c.events.emit('frame',{time:0,dt:0,state:c.state.state});
  };
  try{
    for(const o of objects){
      const part=o.name.split('_NM_')[1];
      const fine=o.name.startsWith('North_Detail_');
      if(low&&fine)throw Error('detail member in low setting '+o.name);
      const sphere=o.boundingSphere.clone().applyMatrix4(o.matrixWorld);
      const range=fine?94:tower.includes(part)?1800:part==='Parks'?980:680;
      const limit=range+sphere.radius;
      const states=[];
      // Move in, then out again through the 14 m hysteresis band.
      for(const [offset,want] of [[15,false],[.25,false],[-.25,true],[13.75,true],[14.25,false]]){
        p.copy(sphere.center);
        p.z+=limit+offset;
        frame();
        states.push(o.visible);
        if(o.visible!==want)throw Error([o.name,range,offset,states,'center',sphere.center.toArray()]);
      }
      report.push({name:o.name,count:o.count,range,radius:sphere.radius,states});
    }
    const required=['Parks','Nose','Cover','Round','ParkTower','Portal','Shikitsu','Lantern',
      'Toho','Seika','Kabuki','Nansan','WestWing','NansanShops','NankaiArcade','Rakuza',
      'CityPassage','CityFront','NambanakaEast',
      'AvenueSpan','CrossFrame','JRBank','Nipponbashi','Hood','Cooler','Pipeway','RoofLot'];
    for(const part of required)if(!report.some(item=>item.name==='North_Shell_NM_'+part))
      throw Error('missing '+part);
    if(!low&&!report.some(v=>v.range===94))throw Error('detail tier absent');
    return report;
  }finally{
    p.copy(orig);
    frame();
  }
}
