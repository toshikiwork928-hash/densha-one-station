async ({up,ratio,device,case:kind,env,ham})=>{
 const c=__densha,r=c.renderer,st=c.state,cam=c.camera,t=c.track,route=c.route,gl=r.getContext(),stations=route.stations;
 const off=c.track.trackAt(st.train.s);
 const mod=performance.getEntriesByType('resource').map(e=>e.name).find(s=>s.includes('/deps/three.js'));
 const THREE=mod?await import(mod):null;
 const {realTrainFor}=await import('/src/route/real-diagram.ts');
 const service=realTrainFor(route,st.sel.service,st.fromIndex,st.endIndex);
 const canonical=ham?null:(await import('/src/world/namba-frame.ts')).nambaFrame(c);
 const start=st.train.s;
 const back=ham&&kind.includes('return');
 const field=back||(ham&&kind.includes('forward'));
 const bridge=ham?route.coastalLandmarks.find(o=>o.kind==='tram-overpass').s:0;
 const crossing=ham?route.crossings.find(o=>o.id.endsWith('hamadera-road')).s:0;
 if(ham&&!(back?start<crossing&&crossing<bridge:start<bridge&&bridge<crossing))throw Error('Hamadera landmark order');
 const anchors=ham?[[back?'諏訪ノ森':'浜寺公園',start],['阪堺跨線橋',bridge],[back?'浜寺公園':'諏訪ノ森',stations[st.endIndex].stopS]]:
   [['なんば',9910],['端',9780,17],['分岐',9650],['パークス',9660,-93,21],['敷津東',9350,-40,-5],['高速',9140,2,15],['今宮戎',9020],['木津中',8810,-60,-10],['JR',8530,2,-8],['新今宮',8510,2,9]];
 let actual=0;
 c.events.on('cameraMode',e=>{actual=e.mode==='cab'?0:e.outsideVariant+1});
 const vecProj=o=>o.toArray().map(x=>+x.toFixed(5));
 window.shotLocation=(view=cam)=>({
   realMode:actual,cameraMode:c.cameraMode,canonical:canonical?.state.train.s,exposure:r.toneMappingExposure,
   targets:Object.fromEntries(anchors.map(([k,s,l=2,h=0])=>[k,vecProj((canonical?.track??t).at(s,l,h).project(view))]))
 });
 const clock=performance.now.bind(performance),render=r.render;
 let time=Math.ceil(clock()),step=0,mode=0;
 window.nambaRender=render;
 // Fast-forward suppresses the main pass but leaves the rain depth
 // capture active. Without presentation SwiftShader can queue hundreds
 // of off-screen passes. Periodically wait for one pixel of that target.
 // No calls here run during a normal frame or during GPU timing.
 let depthFrames=0;
 const depthPixel=new Uint8Array(4);
 const skip=(scene,eye,...args)=>{
   if(scene===c.scene&&eye===cam)return;
   const result=render.call(r,scene,eye,...args);
   const target=r.getRenderTarget();
   if(eye.isOrthographicCamera&&target?.depthTexture&&target.width===256&&target.height===256&&
       ++depthFrames%12===0){
     gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,depthPixel);
     const err=gl.getError();
     if(err)throw Error('rain target readback '+err);
   }
   return result;
 };
 const journey=window.journey={events:[],ticks:[]};
 for(const k of ['depart','ats','arrive','doorOpen','doorClose','doorsClosed'])c.events.on(k,e=>journey.events.push([k,e.station?.name??e.kind,st.train.s,st.t,st.doors,e.judgement]));
 const record=()=>journey.ticks.push([st.train.s,st.train.v,st.t,st.train.notch,st.state,st.doors,st.target,st.ats.state]);
 const mobile=device!=='pc'&&device!=='test';
 const mini=kind.includes('lite');
 if(field)anchors.push(['諏訪ノ森3号踏切',crossing]);
 const shots=back?[[0,'origin',0],[crossing-start-68,'crossing',0],[crossing-start+31,'ham',3],[bridge-start-32,'bridge',0]]:
 field?[[0,'origin',0],[bridge-start-32,'bridge',0],[crossing-start-68,'crossing',0],[crossing-start+31,'ham',3]]:
 ham?[[0,'origin',0],[53,'exit',0],[135,'ham',3],[315,'incoming',0]]:
 up?[[0,'origin',0],[150,'exit',0],[270,'school',3],[556,'bypass',0],[850,'approach',3],[1050,'parks',2],[1160,'yard',0],[1267,'ridge',3],[1280,'incoming',0],[1315,'terraces',3],[1382,'arrival',0]]:
 [[0,'origin',0],[22,'pillar',0],[36,'exit',0],[53,'end',0],[87,'switch',0],[166,'fan',0],[176,'walkway',3],[198,'tip',2],[242,'parks',3],[315,'gardens',3],[465,'cinema',2],[630,'shikitsu',0],[763,'loop',3],[810,'bypass',0],[965,'ebisu',0],[1096,'school',3],[1200,'incoming',0],[1345,'platform',0],[1394,'arrival',3],[-1,'station',3],[-2,'station2',3]];
 const match8=kind.includes('photo8');
 const probe=kind.includes('camtest');
 const timing=kind.includes('measure');
 const entry=kind.includes('entry');
 const control=up?[[0,'face',2],[503,'ramp',2],[526,'girder',2],[550,'clear',2],[1160,'fan',2],[1196,'threshold',2],[1260,'under',2],[1380,'station',2]]:
   [[0,'face',2],[9,'hall',1],[27,'threshold',2],[47,'girder',2],[67,'crossover',2],[89,'clear',2],
    [149,'rearhall',1],[222,'roofedge',1],[710,'ramp',2],[718,'cross',2],[730,'under',2],[753,'clearance',2],[1200,'shinrear',1],[1380,'station',2]];
 // The west expressway and the shops beside the terminal are already
 // visible in formation view at rest, well before the first curve.
 const subset=kind==='downformation'?[[0,'formation',3],[8,'board',3],[42,'awake',3],[91,'post',3],[1394,'arrival',3]]:
   entry?shots.filter(x=>['exit','approach','switch','gardens','arrival','station2'].includes(x[1])):
   probe?control:timing?shots.filter(x=>['origin','switch','gardens','station2'].includes(x[1])):
   match8||kind.includes('roof')?shots.filter(x=>['origin','arrival','station2'].includes(x[1])):mini?shots.filter(x=>['origin','exit','end','switch','tip','gardens','loop','incoming','arrival','station'].includes(x[1])):shots;
 r.render=skip;
 const tick=()=>{time+=50;window.tick();step++;if(step%40===0)record();window.observeNambaCars?.()};
 // The reference phone stopped 2.40 m past the mark. Simulate a few
 // possible coasting/brake inputs on copies. Drive only via setNotch,
 // never move either the actual train or the route's stop coordinates.
 const stepTrain=match8?(await import('/src/sim/train.ts')).stepTrain:null;
 function approach(){
   const end=stations[1].stopS+2.40;
   let best={error:Infinity};
   for(const brake of [-4,-3,-5,-2,-6]){
     for(let coast=0;coast<64;coast++)for(let hold=0;hold<124;hold++){
       const test={...st.train},env={...c.trainEnv};
       let i=0;
       for(;i<255&&test.v>0&&test.s<end+.1;i++){
         test.notch=i<coast?0:i<coast+hold?brake:-4;
         env.gradePermil=t.gradeAt(test.s);
         stepTrain(test,env,.05);
       }
       const error=Math.abs(test.s-end);
       if(test.v===0&&error<best.error)best={coast,brake,hold,error,step};
       if(best.error<.002)return best;
     }
   }
   if(best.error>.0049)throw Error('Stop alignment '+best.error);
   return best;
 }
 const driver=()=>{
   if(!step)return;
   if(step<480&&st.state==='run'&&st.train.s-start<2)c.actions.setNotch(3);
   else if(match8&&st.state==='run'&&st.target===1&&st.train.s>stations[1].stopS-17){
     const p=journey.plan??=approach(),i=step-p.step;
     c.actions.setNotch(i<p.coast?0:i<p.coast+p.hold?p.brake:-4);
   }else __qa.hook();
 };
 function timed(f){Object.defineProperty(performance,'now',{value:()=>time,configurable:true});try{return f()}finally{delete performance.now}}
 function until(mark){
   while(step<8500&&st.state!=='result'){
     const at=mark==null?false:mark>=0?st.train.s>=start+mark:mark===-1?st.state==='dwell'&&st.train.s>start+1300:st.state==='dwell'&&st.train.s>start+1300&&st.t>=stations[1].scheduledArrival+19;
     if(at)return;
     driver();tick();
   }
   if(mark!=null)throw Error('missed '+mark+' at '+st.train.s+' '+st.state+' '+step);
 }
 const vec=a=>a.toArray().map(v=>+v.toFixed(5));
 if(entry){
   const meter=document.querySelector('#meter').getContext('2d');
   const paint=meter.fillText;
   let speed=null;
   meter.fillText=function(text,...args){
     if(this.font.includes('54px'))speed=Number(text);
     return paint.call(this,text,...args);
   };
   const state=window.entryState=()=>({state:st.state,doors:st.doors,s:st.train.s,v:st.train.v,t:st.t,
     speed,notchLabel:document.querySelector('#notches .on')?.textContent,
     closedLamp:document.querySelector('#doorLamp')?.classList.contains('on'),
     notch:st.train.notch,mode:actual,eye:vec(cam.position),direction:vec(cam.getWorldDirection(cam.position.clone()))});
   window.waitEntryDoors=()=>timed(()=>{
     for(let i=0;i<920&&st.doors!=='closed';i++)tick();
     return state();
   });
   window.manualEntryDrive=(n=96)=>timed(()=>{for(let i=0;i<n;i++)tick();return state()});
   window.stepEntryView=()=>timed(()=>{tick();mode=actual;return state()});
   window.sampleReplay=()=>timed(()=>{
     r.render=skip;tick();
     const s0=st.train.s;
     try{for(let i=0;i<200;i++)tick()}finally{r.render=render}
     tick();gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
     return {s0,s1:st.train.s,mode:c.cameraMode,eye:vec(cam.position),lost:gl.isContextLost()};
   });
   window.endReplay=()=>timed(()=>{
     r.render=skip;
     try{for(let i=0;i<8500&&c.cameraMode==='replay';i++)tick()}finally{r.render=render}
   });
 }
 const subjects=['Hamadera_','Shell_','Detail_','station-hall-新今宮','Namba','nmb-','NM_','North_','running-rails','Canopy','Shin-','namba-'];
 const draws=new Map();
 const draw=r.renderBufferDirect;
 window.nambaDraw=draw;
 r.renderBufferDirect=function(camera,scene,g,m,o,...args){
   const before=r.info.render.triangles;
   const result=draw.call(this,camera,scene,g,m,o,...args);
   if(camera===cam&&r.info.render.triangles>before)for(let p=o;p;p=p.parent){
     const n=p.name||p.material?.name;
     if(n&&subjects.some(s=>n.startsWith(s))){draws.set(n,(draws.get(n)||0)+1);break}
   }
   return result;
 };
 function sample(name){
  const base=clock();
  draws.clear();r.render=render;
  try{tick()}finally{r.render=skip}
  const submitted=clock();
  gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  const dt=clock()-base,api={calls:r.info.render.calls,triangles:r.info.render.triangles,submit:submitted-base,ms:dt};
  const image=r.domElement.toDataURL('image/png').split(',')[1];
  const head=t.pathAt(st.train.s,0,0),offset=cam.position.distanceTo(head);
  if(mode!==actual||offset>(mode===0?7:410)||!Number.isFinite(offset))throw Error('camera lag '+offset);
  const rays=[];
  if(THREE&&mode===3&&['arrival','station','station2'].includes(name)){
    const ray=new THREE.Raycaster();
    ray.camera=cam;ray.far=435;
    const objects=[];c.scene.traverseVisible(o=>{if(o.isMesh&&!o.isBatchedMesh&&(!o.isInstancedMesh||o.name.startsWith('North_Shell_NM_')))objects.push(o)});
    for(const [x,y] of [[0,0],[-.16,.3],[.2,-.26],[.49,.26],[-.7,-.06]]){
      ray.setFromCamera({x,y},cam);
      const hit=ray.intersectObjects(objects,false).slice(0,3);
      rays.push([x,y,hit.map(h=>[h.object.name,h.object.parent?.name,h.object.material.name,vec(h.point),h.faceIndex])]);
    }
  }
  const direction=cam.getWorldDirection(cam.position.clone());
  record();
  return {name,ebisuClock:c.scene.getObjectByName('nmb-ebisu-clock')?.material.map.userData.minute,...shotLocation(),s:st.train.s,v:st.train.v,t:st.t,clock:route.startClock+st.t,env:c.envState,eye:vec(cam.position),direction:vec(direction),head:vec(head),offset,rotation:vec(cam.quaternion),fov:cam.fov,px:[r.domElement.width,r.domElement.height],mode,doors:st.doors,lost:gl.isContextLost(),api,draws:Object.fromEntries(draws),rays,image}
 }
 window.sampleNamba=(mark,name,view)=>timed(()=>{
   until(mark);
   while(mode!==view){c.actions.cycleCamera();mode=(mode+1)%5}
   r.setPixelRatio(ratio);r.setSize(innerWidth,innerHeight,false);
   for(let i=0;i<2;i++){driver();tick()}
   driver();return sample(name);
 });
 window.finishNamba=()=>timed(()=>{until(null);record();r.render=render;return {state:st.state,s:st.train.s,t:st.t,stops:st.stops,penalties:st.penalties,overspeed:st.overspeed,steps:step}});
 return {route:route.id,train:service?.no,from:service?.origin,destination:service?.to,startClock:route.startClock,timeOfDay:route.timeOfDay,env:c.envState,headStyle:c.service?.freeKind,stops:[stations[st.fromIndex].name,stations[st.endIndex].name],car:c.service?.kind,cars:c.service?.cars,service:st.sel.service,start,lead:vec(headAt()),camera:cam.aspect,shadows:r.shadowMap.enabled,mod,shots:subset,stations:stations.slice(Math.max(0,st.fromIndex-1),st.endIndex+1).map(s=>[s.name,s.stopS,s.platform,s.scheduledArrival])};
 function headAt(){return off?c.track.at(start,0,0):c.camera.position}
}
