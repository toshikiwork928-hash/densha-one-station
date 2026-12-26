// Vite game, ordinary line selection, game's clock and automatic driver.
const {chromium}=require('playwright'),fs=require('node:fs');
const [port,out,id,quality='low']=process.argv.slice(2),up=id.endsWith('-up');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:quality==='low'?{width:393,height:852}:{width:1152,height:648}});
 const errors=[];
 await p.route('https://**/*',r=>r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}}));
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({id,quality})=>{
   localStorage.setItem('densha.selection.v1',JSON.stringify({routeId:id,service:'airport',stageId:'all',mode:'normal',vehicles:{}}));
   localStorage.setItem('densha.env.v1',JSON.stringify({quality,timeOfDay:'noon',weather:'clear'}));
   const raf=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=f=>f.name==='loop'&&String(f).includes('healthyFrame')?(window.nextFrame=f,0):raf(f);
 },{id,quality});
 await p.goto('http://127.0.0.1:'+port+'/#line=airport',{timeout:180000,waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.__qa&&document.querySelector('#go:enabled'),null,{timeout:360000,polling:500});
 const setup=await p.evaluate(()=>{
   const names=__densha.route.stations.map(x=>x.name);
   for(const [side,station] of [['from',names.includes('関西空港')&&names[0]==='関西空港'?'関西空港':'泉佐野'],['to',names[0]==='関西空港'?'泉佐野':'関西空港']]){
     const e=document.querySelector('[data-range="'+side+'"]');
     e.value=String(names.indexOf(station));e.dispatchEvent(new Event('change',{bubbles:true}));
   }
   document.querySelector('#go').click();
   const c=__densha;
   return [c.route.id,c.state.sel.service,c.state.state,c.route.stations.map(x=>[x.name,x.stopS]),c.state.train.s,c.state.sel.stageId];
 });
 console.log(setup);
 if(setup[0]!== (up?'airport-namba-up':'airport-namba')||setup[1]!=='airport')throw Error('selection');
 const k=id+'-'+quality;
 const shots=up?[850,1090,1360,setup[3][1][1]-5624,4750,7390,8430]:[750,1930,2600,4460,7140,7960,8055,8490,8700].map(x=>x+setup[3].find(([n])=>n==="泉佐野")[1]-180);
 const data=await p.evaluate(({shots,k,record,settled})=>{
   const c=__densha,s=c.state,rows=[],images=[];
   let index=0;
   for(let i=0;i<850&&s.state!=='result';i++){
     __advance(1,1/30,()=>{if(index===3 && s.train.s>=shots[index])return true;return __qa.hook()});
     rows.push([s.t,s.train.s,s.train.v,s.state]);
     if(s.train.s>=shots[index]){
       if(record){
         for(const mode of ['cab','outside']){
           c.cameraMode=mode;c.events.emit('cameraMode',{mode,outsideVariant:0});
           c.events.emit('frame',{dt:0,time:s.t,state:s.state});
           const paused=s.paused;s.paused=true;
           // __advance runs physics without drawing. After a long jump let
           // indoor exposure settle at the actual camera, not the last stop.
           if(settled){
             const draw=c.renderer.render;c.renderer.render=()=>{};
             try{nextFrame();nextFrame()}finally{c.renderer.render=draw}
             for(let j=0;j<24;j++)c.events.emit('frame',{dt:.125,time:s.t,state:s.state});
           }
           nextFrame();s.paused=paused;
           if(c.renderer.getContext().isContextLost()||document.body.innerText.includes("描画を続けられない"))throw Error("lost");
           images.push({exposure:c.light.tunnel,name:k+'-'+index+'-'+mode,jpg:c.renderer.domElement.toDataURL('image/jpeg',.88).split(',')[1],pos:c.camera.position.toArray(),s:s.train.s});
         }
       }
       index++;if(settled&&index===4)break;
     }
   }
   return {rows,log:__qa.log,state:s.state,images};
 },{shots,k,record:!process.env.SKIP,settled:!!process.env.PORTAL});
 const {images,...result}=data;
 for(const {name,jpg}of images)fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(jpg,'base64'));
 fs.writeFileSync(out+'/'+k+'.json',JSON.stringify({setup,...result,errors,exposure:images.map(x=>x.exposure),frames:images.map(({jpg,exposure,...x})=>x)}));
 console.log(result.state,result.rows.at(-1),result.log.slice(-2),errors);
 if(errors.length||(process.env.PORTAL?images.length!==8:result.state!=='result'))throw Error('drive');
 }finally{await b.close()}
})()
