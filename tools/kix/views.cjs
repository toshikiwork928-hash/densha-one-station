// Same fixed inspector and two settling frames as tools/south/views.cjs.
const {chromium}=require('playwright'),fs=require('node:fs');
const [port,out,quality='mid',id='airport']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const mobile=quality==='low';
const cameras=id==='airport' ? [
 [1944,-9.2,.4,3.32,-4.6,3.32],[8060,0,54],[8160,0,40],[8290,0,48],
 [8510,-2.2,60],[8690,-5.2,60],[7790,0,40],[1971,-9.2,50],[4430,0,40],[2320,0,41],
 [8320,-64,26,66,0,0],[6760,0,50],
 [1950,-9.2,.4,3.32,-4.6,3.32],[7954,0,45],[8010,0,40],[1950,0,.4,3.32,-4.6,3.32],
 [2070,4,.4,3.32,8.6,3.32],[2070,13.2,.4,3.32,8.6,3.32],
 [8430,0,54],[8713,-5.2,40],[1950,-13.5,.4,3.32,-4.6,3.32]
] : [[5958,0,38],[6070,0,38]];
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1152,height:648}});
 const errors=[];
 const glbs=[];p.on("response",r=>{if(r.url().includes(".glb.gz"))glbs.push([r.url().split("/").pop(),r.status()])});
 await p.route('https://**/*',route=>route.fulfill({status:204,body:''}));
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'||m.text().includes('GLB')||m.text().includes('lost'))console.error(m.text().slice(0,240))});
 await p.addInitScript(quality=>{
 localStorage.setItem('densha.env.v1',JSON.stringify({quality,timeOfDay:'noon',weather:'clear'}));
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.name==='loop'&&String(f).includes('healthyFrame')?(window.nextFrame=f,0):raf(f);
 },quality);
 await p.goto('http://127.0.0.1:'+port+'/?inspect=1&route='+id,{timeout:200000});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&document.querySelector('.scene-inspector'),null,{timeout:160000});
 const ready=await p.evaluate(()=>[__densha.route.id,performance.now(),performance.getEntriesByType('resource').filter(e=>e.name.includes('glb.gz')).map(e=>[e.name.split('/').pop(),e.transferSize])]);
 console.log(ready);if(ready[0]!==id)throw Error('route');
 fs.writeFileSync(out+"/"+id+"-"+quality+"-load.json",JSON.stringify({ready,glbs}));
 for(const [width,height] of mobile?[[393,852],[320,568]]:[[1152,648]]){
 if(process.env.WIDTH&&width!==Number(process.env.WIDTH))continue;
 await p.setViewportSize({width,height});
 await p.waitForFunction(([w,h])=>__densha.renderer.domElement.width===w&&__densha.renderer.domElement.height===h,[width,height]);
 for(const night of process.env.DRY?[false]:process.env.WET?[true]:[false,true])for(const [i,[s,lat,a,y=3.35,llat=lat,ly=2.57,trainS=s-25]] of cameras.entries()){
 if(process.env.SAMPLE&&!process.env.SAMPLE.split(',').map(Number).includes(i))continue;
 const key=id+'-'+i+'-'+width+(night?'-rain':'');
 if(fs.existsSync(out+'/'+key+'.jpg'))continue;
 const v={s,lat,y,ls:s+a,llat,ly};
 const data=await p.evaluate(({v,night,width,height,trainS})=>{
 const c=__densha;window.__inspectCam=v;
 c.events.emit('envChange',{weather:night?'rain':'clear',timeOfDay:night?'night':'noon',intensity:.6});
 // syncClock resets the train when a title-scene capture changes time of day.
 c.state.train.s=trainS;
 const draw=c.renderer.render;c.renderer.render=()=>{};
 try{nextFrame();nextFrame()}finally{c.renderer.render=draw}
 if((night&&c.light.night<.99)||(!night&&c.light.night>.0001)) for(let n=0;n<60;n++)c.events.emit('frame',{dt:.5,time:(n+1)*.5,state:'title'});
 const t=performance.now();nextFrame();
 const el=c.renderer.domElement;
 if(c.camera.position.distanceTo(c.track.at(v.s,v.lat,v.y))>.01||c.renderer.getContext().isContextLost())throw Error('invalid capture '+JSON.stringify([v,c.camera.position,c.renderer.getContext().isContextLost(),document.body.innerText.slice(-210)]));
 if(el.width!==width||el.height!==height)throw Error('viewport');
 if(Math.abs(c.state.train.s-trainS)>.002)throw Error('train reset');
 const jpg=el.toDataURL('image/jpeg',.9).split(',')[1],{calls,triangles}=c.renderer.info.render;
 return {trainS:c.state.train.s,jpg,calls,triangles,ms:Math.round(performance.now()-t),light:Math.round(c.light.night*1000)/1000,cam:c.camera.position.toArray(),fov:c.camera.fov};
 },{v,night,width,height,trainS});
 const {jpg,...stats}=data;
 fs.writeFileSync(out+'/'+key+'.jpg',Buffer.from(jpg,'base64'));
 fs.appendFileSync(out+'/views.jsonl',JSON.stringify({key,v,...stats})+'\n');
 console.log(key,stats.ms);
 }
 }
 if(process.env.CHECK&&id==="airport"){
  const r=await p.evaluate(require("../south/instance-check.cjs"));
  fs.writeFileSync(out+"/glb-"+quality+".json",JSON.stringify(r));
  for(const [part,n] of Object.entries({Bore:18,Mouth:2,RinkuBoard:4,ParkingPier:18,MeshWall:118}))
   if(r.result['South_Shell_'+part]?.count!==n)throw Error('missing '+part);
  if(r.hits.length||r.samples.hits.length)throw Error('clearance');
  console.log("decoded",r.instances,r.tested,r.hits.length,r.samples.hits.length);
 }
 if(errors.length)throw Error(JSON.stringify(errors));
 await p.close();
 }finally{await b.close()}
})()
