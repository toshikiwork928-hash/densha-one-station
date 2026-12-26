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
 if(only&&!id.includes(only))continue;
 const p=await browser.newPage({viewport:{width:800,height:450}});
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(n=>{window.name=n;
 localStorage.setItem('densha.env.v1',JSON.stringify({quality:'low',timeOfDay:window.name==='night'?'night':'noon',weather:window.name==='night'?'rain':'clear'}));
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.name==='loop'?(window.nextFrame=f,0):raf(f);
 },process.argv[5]||"day");
 console.log('loading',id);
 await p.goto('http://localhost:'+port+'/?inspect=1&route='+id,{timeout:180000});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&document.querySelector('.scene-inspector'),null,{timeout:180000});
 const info=await p.evaluate(()=>{
 const c=__densha;
 document.querySelector('.scene-inspector').style.display='none';
 c.cameraMode='cab';
 return [c.track.length,c.route.stations.map(s=>s.name),performance.now(),performance.getEntriesByType('resource').reduce((a,x)=>a+x.transferSize,0)];
 });
 console.log(id,info);
 for(const [width,height,night] of (process.argv[5]==='night'?[[393,852,true]]:[[800,450,false],[320,568,false]])){
 await p.setViewportSize({width,height});
 for(const [i,target] of points.entries()){
 const s=(up?info[0]-target:target)-55;
 const data=await p.evaluate(({s,night})=>{
 const c=__densha;
 c.state.train.s=s;
 c.events.emit('envChange',{weather:night?'rain':'clear',timeOfDay:night?'night':'noon',intensity:.6});
 const t=performance.now();
 nextFrame();
 const canvas=c.renderer.domElement;
 const jpg=canvas.toDataURL('image/jpeg',.85).split(',')[1];
 const {calls,triangles}=c.renderer.info.render;
 return {jpg,calls,triangles,ms:Math.round(performance.now()-t),light:c.light.night,cam:c.camera.position.toArray()};
 },{s,night});
 const {jpg,...stats}=data,key=id+'-'+i+'-'+width;
 fs.writeFileSync(out+'/'+key+'.jpg',Buffer.from(jpg,'base64'));
 fs.appendFileSync(out+'/stats.jsonl',JSON.stringify({key,s,...stats})+'\n');
 console.log(key,stats.ms,stats.light);
 }
 }
 await p.close();
 }
 }finally{await browser.close()}
})()
