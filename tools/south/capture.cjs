// Run against a Vite dev server. Chromium with software WebGL, no production hooks.
const {chromium}=require('playwright'), fs=require('node:fs');
const [, ,port,out,only]=process.argv;
const routes={
 'izumisano-misaki':[1190,2650,4296,5650,8227,9970,11850,12900,16737],
 'misaki-wakayamako':[3413,5009,7634,11150,12866],
 airport:[1660,4400]
};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 for(const [line,points] of Object.entries(routes))for(const up of [false,true]){
 const id=line+(up?'-up':'');
 if(process.argv[5]==='field'&&up)continue;
 if(only&&!id.includes(only))continue;
 const retry=process.argv[5]==='first';
 const rinku=process.argv[5]==='rinku';
 const p=await browser.newPage({viewport:{width:800,height:450}});
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(()=>{
 localStorage.setItem('densha.env.v1',JSON.stringify({quality:'low',timeOfDay:'noon',weather:'clear'}));
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.name==='loop'?(window.nextFrame=f,0):raf(f);
 });
 console.log('loading',id);
 await p.goto('http://localhost:'+port+'/?inspect=1&route='+id,{timeout:420000});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&document.querySelector('.scene-inspector'),null,{timeout:420000});
 const info=await p.evaluate(()=>{
 const c=__densha;
 document.querySelector('.scene-inspector').style.display='none';
 c.cameraMode='cab';
 return [c.track.length,c.route.stations.map(s=>s.name),performance.now(),performance.getEntriesByType('resource').reduce((a,x)=>a+x.transferSize,0)];
 });
 console.log(id,info);
 for(const [width,height,night] of [[800,450,false],[320,568,false],[393,852,true]]){
 if((retry && width===800)||(rinku && width!==800))continue;
 await p.setViewportSize({width,height});
 await p.waitForFunction(({width,height})=>{
   const el=window.__densha.renderer.domElement;
   return el.width===width && el.height===height;
 },{width,height},{timeout:30000});
 for(const [i,target] of points.entries()){
 if(process.env.FIRST_WET && (!night||i!==0))continue;
 if(retry && i>0)break;
 if(rinku && i>0)break;
 const s=rinku?await p.evaluate(()=>{
   const {from,to}=__densha.route.stations.find(t=>t.name==='りんくうタウン').platform;
   return (from+to)/2-55;
 }):(up?info[0]-target:target)-55;
 const data=await p.evaluate(({s,night})=>{
 const c=__densha;
 c.events.emit('envChange',{weather:night?'rain':'clear',timeOfDay:night?'night':'noon',intensity:.6});
 // syncClock resets the train when a title-scene capture changes time of day.
 c.state.train.s=s;
 // The frame handlers cull from the previous camera. Settle after each jump
 // without sending extra frames to the GPU, including the weather transition.
 const draw=c.renderer.render;
 c.renderer.render=()=>{};
 try{nextFrame()}finally{c.renderer.render=draw}
 if(night && c.light.night<.99){
   for(let n=0;n<60;n++) c.events.emit('frame',{dt:.5,time:(n+1)*.5,state:'title'});
 }
 const t=performance.now();
 nextFrame();
 const canvas=c.renderer.domElement;
 if(c.renderer.getContext().isContextLost()||c.cameraMode!=='cab')throw Error('cab');
 if(Math.abs(c.state.train.s-(s))>.002)throw Error('train reset');
 const jpg=canvas.toDataURL('image/jpeg',.85).split(',')[1];
 const {calls,triangles}=c.renderer.info.render;
 return {trainS:c.state.train.s,jpg,calls,triangles,ms:Math.round(performance.now()-t),light:Math.round(c.light.night*1000)/1000,cam:c.camera.position.toArray()};
 },{s,night});
 const {jpg,...stats}=data,key=id+'-'+(rinku?'rinku':i)+'-'+width;
 fs.writeFileSync(out+'/'+key+'.jpg',Buffer.from(jpg,'base64'));
 fs.appendFileSync(out+'/stats.jsonl',JSON.stringify({key,s,...stats})+'\n');
 console.log(key,stats.ms,stats.light);
 }
 }
 await p.close();
 }
 }finally{await browser.close()}
})()
