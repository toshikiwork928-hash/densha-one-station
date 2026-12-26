// node tools/vegetation/views.cjs PORT pc|phone base|kit normal|night|park|plots
// QA_CACHE optionally serves the game's own cached train/texture files.
// Suppress inter-frame clock jitter by waiting past MAX_DT before each tick.
const {chromium}=require('playwright'),fs=require('fs'),crypto=require('crypto'),path=require('path'),assert=require('assert/strict');
(async()=>{

const [port,device='pc',tag='kit',mode='normal']=process.argv.slice(2),mobile=device!=='pc',dir=path.join(process.env.QA_OUT||'out/vegetation',tag)+'-'+device+'-'+mode;
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disk-cache-size=1048576','--autoplay-policy=no-user-gesture-required']});
const cache=process.env.QA_CACHE,origin='http://127.0.0.1:'+Number(port);
try{
const park=mode==="park",plots=mode==='plots';
const routeId=plots?'izumisano':park?"shiokaze":"airport-up",service=park||plots?"local":"airport",quality=mobile?"low":"mid";
const viewport=device==='pc'?{width:960,height:564}:device==='phone'?{width:393,height:758}:{width:844,height:390};
const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'densha.selection.v1',value:JSON.stringify({routeId,stageId:'0-1',service,mode:'normal',vehicles:{}})},{name:'densha.env.v1',value:JSON.stringify({timeOfDay:'noon',weather:'clear',intensity:.6,quality})}]}]}});
p.on('response',async r=>{if(/(koya|south|kyoshi|station-entries|hamadera|ishizu-shore|garden-trees|frontage|north-city).*glb/.test(r.url())) fs.appendFileSync(dir+'/responses.log',r.status()+' '+r.url()+'\n')});
await p.addInitScript(()=>performance.setResourceTimingBufferSize(4096));
p.setDefaultTimeout(540000);let errors=[];
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,360))});p.on('console',m=>{if(['error','warning'].includes(m.type())){if(m.type()==='error')errors.push(m.text().slice(0,2100));console.log(m.text().slice(0,360))}});
if(cache)await p.route('**/*',async r=>{const url=r.request().url();if(url.startsWith(origin+'/'))return r.continue();const fp=cache+'/'+crypto.createHash('sha256').update(url).digest('hex')+path.extname(new URL(url).pathname);if(!fs.existsSync(fp)){console.log('missing',new URL(url).hostname);return r.abort()}await r.fulfill({path:fp,headers:{'access-control-allow-origin':'*','content-type':fp.endsWith('.png')?'image/png':'model/gltf-binary'}})});
await p.addInitScript(()=>{const proto=WebGL2RenderingContext.prototype,compile=proto.compileShader;proto.compileShader=function(s){compile.call(this,s);if(!this.getShaderParameter(s,this.COMPILE_STATUS))console.error('compile fail',this.getShaderInfoLog(s))};const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{if(f.name==='loop'){window.tick=f;return 0}return raf(f)};let seed=12127;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
// Keep the game and route intact. Extend the loader timeout only on
// this two-core software renderer, never in the game or its deployment.
await p.addInitScript(()=>{const t=setTimeout.bind(window);window.setTimeout=(fn,n,...args)=>t(fn,n===20000?180000:n,...args)});
const started=Date.now();console.log(dir,new Date());
if(park){
 await p.goto(origin+'/?inspect=1&route=shiokaze',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.tick&&document.querySelector('.scene-inspector'),null,{polling:250});
 const frames=await p.evaluate(mobile=>{
   const c=window.__densha,ren=c.renderer,gl=ren.getContext(),cam=c.camera.clone(),t=c.track;
   c.actions.selectStage(0);c.actions.startOrRetry();
   ren.setPixelRatio(mobile?.75:1);ren.setSize(innerWidth,innerHeight,false);
   const stats=[];
   for(const [name,s,l,h,ds,dl,height] of [['park',5780,-48,6,5825,-96,3.8],['wood',6030,-68,4.1,6070,-89,3.8],['canopy',5930,-110,16,5890,-93,3.8],['track',5740,0,4.2,5790,-37,3.2]]){
     c.state.train.s=s-7;c.state.target=6;
     cam.position.copy(t.at(s,l,h));cam.lookAt(t.at(ds,dl,height));cam.fov=mobile?69:55;cam.updateProjectionMatrix();
     c.camera.position.copy(cam.position);c.camera.quaternion.copy(cam.quaternion);c.camera.updateMatrixWorld();
     c.events.emit('frame',{dt:.31,time:1,state:c.state.state});
     c.camera.position.copy(cam.position);
     ren.render(c.scene,cam);
     gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
     const ids={};
     c.scene.traverseVisible(o=>{if(o.name.startsWith('Canopy_'))ids[o.name]=(ids[o.name]||0)+o.count});
     stats.push({name,ids,eye:cam.position.toArray(),calls:ren.info.render.calls,triangles:ren.info.render.triangles,lost:gl.isContextLost(),png:ren.domElement.toDataURL('image/webp',.91).split(',')[1]});
   }
   return stats;
 },mobile);
 for(const row of frames){fs.writeFileSync(dir+'/'+row.name+'.webp',Buffer.from(row.png,'base64'));delete row.png}
 fs.writeFileSync(dir+'/data.json',JSON.stringify(frames));console.log(frames);assert(!errors.length);return;
}
await p.goto(origin+(plots?'/#line=shiokaze':'/#line=airport'),{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__densha&&window.tick&&document.querySelector('#go:not([disabled])'),null,{polling:200});
if(plots){
 await p.waitForFunction(()=>window.__qa?.hook&&window.__densha?.assetsReady,null,{polling:200});
 const selected=await p.evaluate(()=>{
   const c=window.__densha,names=c.route.stations.map(st=>st.name);
   for(const [side,name] of [['from','鶴原'],['to','泉佐野']]){
     const el=document.querySelector('select[data-range="'+side+'"]');
     el.value=String(names.indexOf(name));
     if(!el.value)throw Error('No '+name+' on '+names);
     el.dispatchEvent(new Event('change',{bubbles:true}));
   }
   return [c.route.id,...[...document.querySelectorAll('select[data-range]')].map(el=>el.selectedOptions[0]?.textContent)];
 });
 console.log(selected);
 await p.screenshot({path:dir+'/menu.png'});
 // Advance the ordinary game loop at 20 Hz. The game's test driver operates
 // the controls. Do not assign the train's position, camera, doors or signal.
 await p.evaluate(mobile=>{
   document.querySelector('#go').click();
   const c=window.__densha,s=c.state,ren=c.renderer,gl=ren.getContext(),r=c.route;
   const render=ren.render;
   // Suppress only the intermediate main view. Three.js can request its own
   // nested draws for reflections, including on the first visible frame.
   const skipMain=(scene,cam,...args)=>{
     if(scene!==c.scene||cam!==c.camera)return render.call(ren,scene,cam,...args);
   };
   ren.render=skipMain;
   const ends=[r.stations[s.fromIndex].name,r.stations[s.endIndex].name];
   const records=[],start=s.train.s;
   c.actions.cycleCamera();
   // __advance omits cab.update. Use loop() for every physics step so the
   // chase camera, its smoothing and the active LOD actually follow the train.
   let k=0,now=Math.ceil(performance.now());
   window.samplePlot=mark=>{
     Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
     try {
       while(k<6400 && s.state!=='result'){
         if(__qa.hook())break;
         now+=50;window.tick();
         if(k++%100===0)records.push([s.train.s,s.train.v,s.t,s.train.notch,s.state,s.doors,s.target,s.ats.state]);
         if(mark==null||s.train.s-start<mark)continue;
         ren.setPixelRatio(mobile?.75:1);ren.setSize(innerWidth,innerHeight,false);
         const eye=c.camera.position,lead=c.track.trackAt(s.train.s);
         const offset=Math.hypot(lead.x-eye.x,lead.z-eye.z);
         ren.render=render;
         try{ren.render(c.scene,c.camera)}finally{ren.render=skipMain}
         return {mark,offset,s:s.train.s,v:s.train.v,t:s.t,eye:eye.toArray(),camera:c.cameraMode,
           hud:document.querySelector('#hudInfo').innerText,lost:gl.isContextLost(),
           calls:ren.info.render.calls,triangles:ren.info.render.triangles,
           image:ren.domElement.toDataURL('image/webp',.92).split(',')[1]};
       }
       if(mark!=null)throw new Error('Missed moving sample '+mark+' at '+s.train.s);
       ren.render=render;
       return {ends,start,records,log:__qa.log,state:s.state,penalties:s.penalties};
     }finally{delete performance.now}
   };
 },mobile);
 const frames=[];
 // The chase camera trails the head by about 102 m. The wide PC lens
 // still sees the inspected plots at the edge of the frame as we pass.
 for(const mark of mobile?[510,540,1470,1500]:[606,628,1550,1568]){
   const f=await p.evaluate(m=>window.samplePlot(m),mark);
   fs.writeFileSync(dir+'/'+mark+'.webp',Buffer.from(f.image,'base64'));delete f.image;
   await p.screenshot({path:dir+'/'+mark+'.png'});
   frames.push(f);
 }
 const result={...await p.evaluate(()=>window.samplePlot(null)),frames};
 fs.writeFileSync(dir+'/data.json',JSON.stringify({...result,selected,errors}));
 console.log(result.ends,result.state,result.frames.length,result.log.slice(-5));
 assert.deepEqual(result.ends,['鶴原','泉佐野']);assert.equal(result.state,'result');
 assert.equal(result.frames.length,4);assert(result.frames.every(f=>!f.lost&&f.v>0&&f.offset>70&&f.offset<130));
 for(let i=1;i<result.frames.length;i++){
   const [a,b]=result.frames.slice(i-1,i+1);
   assert(Math.hypot(...b.eye.map((v,j)=>v-a.eye[j]))>5,'camera did not follow train');
 }
 assert(!errors.length);return;
}
assert(!errors.length);console.log('menu',await p.evaluate(()=>[...document.querySelectorAll('select[data-range]')].map(el=>el.selectedOptions[0]?.textContent)))
await p.screenshot({path:dir+'/menu.png'})
const data=await p.evaluate(([mobile,night])=>{
 document.querySelector('#go').click();
 const c=window.__densha,s=c.state,ren=c.renderer,gl=ren.getContext(),r=c.route;
 const key=code=>{for(const type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{code}))};
 const draw=ren.render;ren.render=()=>{};
 __advance(4);for(let k=0;k<180&&s.doors!=='closed';k++)__advance(.5);
 for(let k=0;k<12&&s.train.notch<3;k++)key('ArrowUp');
 key('KeyV');
 const records=[];
 for(let k=0;k<190&&s.train.s<r.stations[1].stopS-5624;k++){
   // Switch after departure so the same service runs in both comparisons.
   // Let the normal lighting transition settle before recording the frame.
   if(night&&k===120)c.events.emit('envChange',{timeOfDay:'night',weather:'rain',intensity:.72});
   if(s.ats.state==='warn')key('KeyA');__advance(.5);
   if(k%10===0)records.push([s.train.s,s.train.v,s.t,s.train.notch,s.state,s.doors])
 }
 ren.render=draw;
 const snap=left=>{
  s.train.s=r.stations[1].stopS-left-1.55;s.train.v=70/3.6;s.t=35852.18-r.startClock;
  __advance(.03,.03);
  ren.setPixelRatio(mobile?.75:1);ren.setSize(innerWidth,innerHeight,false);
  tick();
  const times=[];
  for(let i=0;i<(night||left!==5624?1:4);i++){
   const start=performance.now();ren.render(c.scene,c.camera);gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));times.push(performance.now()-start);
  }
  const out={light:{...c.light},weather:c.envState.weather,s:s.train.s,clock:s.t+r.startClock,mode:s.state,camera:c.cameraMode,eye:c.camera.position.toArray(),render:{...ren.info.render},memory:{...ren.info.memory},times,lost:gl.isContextLost(),hud:document.querySelector('#hudInfo').innerText};
  return out;
 };
 window.snap=snap;
 return {id:r.id,clock:r.startClock,stops:r.stations.slice(0,2).map(x=>[x.name,x.stopS,x.scheduledArrival]),records,bridge:r.airportBridge,first:snap(5624)};
},[mobile,mode==='night']);
if(mode==='night')assert(data.first.light.night>.90&&data.first.weather==='rain',JSON.stringify(data.first));
console.log(JSON.stringify(data));fs.writeFileSync(dir+'/data.json',JSON.stringify(data));
for(const [q,n] of (mode==='night'?[[5624,true]]:[[5624,false],[5360,false]])){
 const item=n?'rain':String(q);
 if(q!==5624){const other=await p.evaluate(q=>snap(q),q);fs.writeFileSync(dir+'/'+item+'.json',JSON.stringify(other))}
 await p.screenshot({path:dir+'/'+item+'.png'})
}
assert(!errors.length);console.log('done')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
