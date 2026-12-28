// Evaluated on the ordinary development menu page by drive.py --boarding.
// Read live people, train shell materials and UV sills. The extra camera is a
// clone for a single render. It never changes the player view or train state.
(async ([phase,moduleURL]) => {
  const c=window.__densha, s=c.state, train=c.scene.getObjectByName('playerTrain');
  const {platformPassengers,paintedDoorSill}=await import(moduleURL);
  const station=c.route.stations[s.target].name;
  const stamp=event=>window.events1a.findLast(([key,name])=>name===station&&key===event)[2];
  const check=(ok,msg)=>{if(!ok)throw Error(station+' '+phase+' '+msg);};
  const round=n=>Number(n.toFixed(6));
  const lead=phase==='full'?stamp('doorOpen')+1.38:
    phase==='walk'?window.platform1a.walk:phase==='slide'?stamp('doorClose')+2.48:0;
  if(lead>s.t)window.__advance(9,1/30,()=>s.t>=lead||window.__qa.hook());
  if(phase!=='shut')window.qaTick();
  check(c.cameraMode==='outside'&&train.visible&&s.train.v===0&&s.state==='dwell','train not at rest');
  const base=c.scene.getObjectByName('StationPilot_'+station);
  check(base?.visible,'station not displayed');
  const localPoint=v=>base.worldToLocal(v.clone()).toArray().map(round);
  const people=platformPassengers(c).filter(p=>p.station===station);
  const active=people.filter(p=>p.journey?.train===train);
  const open=[],sliding=[];
  for(const [car,obj] of train.children.entries()){
    const shell=obj.getObjectByName('train-shell');
    shell.updateWorldMatrix(true,false);
    for(const [side,material] of shell.material.entries()){
      if(material.customProgramCacheKey().startsWith('passenger-doors-v1:'))sliding.push([car,side]);
      if(!material.userData.doorsOpen)continue;
      for(const door of material.userData.passengerDoors){
        const sill=paintedDoorSill(shell.geometry,side,door);
        check(sill,'missing UV match');
        open.push({car,side,sill:sill.applyMatrix4(shell.matrixWorld)});
      }
    }
  }
  const full=phase==='full'||phase==='walk';
  check(open.length===(full?16:0)&&sliding.length===(phase==='slide'?4:0),'door material mismatch');
  check(s.doors===(full?'open':phase==='slide'?'closing':'closed'),'door state mismatch');
  const record={station,phase,time:round(s.t),position:round(s.train.s),speed:s.train.v,
    open:open.length,sliding,walking:active.length};
  if(phase==='full'){
    check(active.length>0,'no passengers in motion '+JSON.stringify({
      total:platformPassengers(c).length,here:people.length,gone:people.filter(p=>p.gone).length,
      other:people.filter(p=>p.journey).map(p=>p.journey.train.name),dwell:s.dwellT,time:s.t,lead}));
    const {slab,face}=active[0], {width,height,depth}=slab.geometry.parameters;
    const rows=record.sills=open.map(({car,side,sill})=>{
      const local=slab.worldToLocal(sill.clone());
      const gap=face*local.x-width/2,step=local.y-height/2;
      check(gap>.015&&gap<.6&&step>-.045&&step<.55&&Math.abs(local.z)<depth/2-.62,'invalid sill');
      return {car,side,gap:round(gap),step:round(step),z:round(local.z),at:localPoint(sill)};
    });
    const boarders=record.journeys=active.map(p=>{
      const {points,length,start,pace}=p.journey;
      const at=points.at(-1),door=rows.findIndex(r=>Math.abs(r.z-at.z)<.001);
      check(p.slab===slab&&p.face===face&&door>=0,'passenger misses opening');
      return {door,points:points.map(v=>localPoint(slab.localToWorld(v.clone()))),length,pace,start,finish:start+length/pace};
    });
    check(new Set(boarders.map(b=>b.door)).size===boarders.length,'door shared by two actors');
    // Aim down the boarding edge at an actual passenger, with a half-metre of
    // walking still to go in the second image. Freeze this view through closing.
    const chosen=boarders.reduce((a,b)=>a.finish>b.finish?a:b);
    const view=rows[chosen.door];
    // At Tadaoka, approaching the first car from the middle of platform 2
    // puts the camera behind a catenary pole. Look back from the north end.
    const north=station==='忠岡' && view.at[0]<0 && view.car===0;
    const along=north || view.z>0?-4.18:4.18;
    const cam=c.camera.clone();
    cam.fov=53;
    cam.position.copy(slab.localToWorld(slab.position.clone().set(
      face*(width/2-2.08),height/2+1.54,view.z+along)));
    cam.lookAt(slab.localToWorld(slab.position.clone().set(face*(width/2-.29),height/2+1.06,view.z)));
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    window.platform1a={cam,passengers:active,walk:chosen.finish-.57/chosen.pace,door:chosen.door,
      panels:rows.filter((r,i)=>i===0||rows[i-1].car!==r.car).map(r=>[r.car,r.side])};
  }
  const {cam,passengers,door,panels}=window.platform1a;
  record.focus=door;
  if(phase==='slide')check(JSON.stringify(sliding)===JSON.stringify(panels),'wrong side closing');
  record.arrived=passengers.filter(p=>p.gone).length;
  check(record.arrived+active.length===passengers.length,'journey interrupted');
  if(phase==='walk')check(active.length>0,'walk not visible in timing window');
  if(!full)check(active.length===0,'boarding unfinished at closure');
  record.view=cam.matrixWorldInverse.toArray();
  record.projection=cam.projectionMatrix.toArray();
  const r=c.renderer;
  r.render(c.scene,cam);
  check(!r.getContext().isContextLost(),'context lost');
  record.image=r.domElement.toDataURL('image/webp',.94).split(',')[1];
  return record;
})
