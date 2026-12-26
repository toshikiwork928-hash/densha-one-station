const {chromium}=require('playwright'),fs=require('node:fs');
const [port,out,quality='mid']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:quality==='mid'?{width:1152,height:648}:{width:393,height:852}});
 const errors=[];
 await p.route('https://**/*',r=>r.fulfill({status:204,body:''}));
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 // Read-only probe on Vite's dev response. No changes to saved routes or player code.
 await p.route('**/src/main.ts*',async r=>{
   const response=await r.fetch();
   const text=await response.text();
   const body=text.replace('const world = buildWorld(ctx);',`window.rQA=[];
     (await import('/src/world/road-verge.ts')).observeReservedRoad(ctx,(pts,w)=>window.rQA.push([pts,w]));
     const world = buildWorld(ctx);`);
   if(body===text)throw Error('probe');
   await r.fulfill({response,body});
 });
 await p.addInitScript(q=>{
   localStorage.setItem('densha.env.v1',JSON.stringify({quality:q,timeOfDay:q==='low'?'night':'noon',weather:q==='low'?'rain':'clear'}));
   const raf=window.requestAnimationFrame.bind(window);
   window.requestAnimationFrame=f=>f.name==='loop'&&String(f).includes('healthyFrame')?(window.nextFrame=f,0):raf(f);
 },quality);
 await p.goto('http://127.0.0.1:'+port+'/?inspect=1&route=sakuragaoka',{timeout:200000});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&window.__qa&&document.querySelector('.scene-inspector'),null,{timeout:180000});
 if(process.env.FIXED){
   const fixed=await p.evaluate(()=>{
    const c=__densha,s=c.state,rows=[];
    c.actions.selectStage(0);c.actions.startOrRetry();
    for(let i=0;i<260&&s.state!=='result';i++){
      __advance(1,1/30,__qa.hook);
      rows.push([s.state,s.train.s,s.train.v,s.t]);
    }
    return {rows,log:__qa.log,state:s.state,env:[c.envState.timeOfDay,c.envState.weather]};
   });
   if(errors.length||fixed.state!=='result')throw Error('fixed run '+JSON.stringify(errors));
   console.log(fixed.env,fixed.rows.at(-1),fixed.log.at(-1));
   fs.writeFileSync(out+'/'+quality+'-fixed.json',JSON.stringify(fixed));
   return;
 }
 const check=await p.evaluate(require('./check.cjs'));
 console.log(quality,check.instances,check.tested,check.hits.length,check.samples.hits.length,check.roads,check.rHits.length);
 fs.writeFileSync(out+'/'+quality+'.json',JSON.stringify(check));
 await p.addStyleTag({content:'.scene-inspector{display:none!important} #hud{display:block!important}'});
 await p.getByText('運転台',{exact:true}).last().evaluate(e=>e.click());
 const play=await p.evaluate(()=>{
  const c=__densha,a=c.actions,s=c.state;
  c.cameraMode='cab';c.events.emit('cameraMode',{mode:'cab'});
  a.selectStage(0);a.startOrRetry();
  const rows=[];
  for(let i=0;i<260&&s.state!=='result';i++){
    __advance(1,1/30,__qa.hook);
    rows.push([s.state,s.train.s,s.train.v,s.t]);
    if(s.train.s>1750)break;
  }
  // The accelerated QA loop advances the simulation without drawing.
  // Let camera-following LOD and light observers see the new cab pose.
  const render=c.renderer.render;c.renderer.render=()=>{};
  try {nextFrame();nextFrame()}finally{c.renderer.render=render}
  nextFrame();return {rows,log:__qa.log,cam:c.cameraMode,route:c.route.id};
 });
 console.log(play.rows.at(-1),play.log);
 await p.screenshot({timeout:240000,path:out+'/'+quality+'.jpg',quality:90});
 const end=await p.evaluate(()=>{
  const c=__densha;
  for(let i=0;i<160&&c.state.state!=='result';i++)__advance(1,1/30,__qa.hook);
  return {state:c.state.state,s:c.state.train.s,log:__qa.log};
 });
 console.log(end);
 fs.writeFileSync(out+'/'+quality+'-play.json',JSON.stringify({play,end,errors}));
 if(errors.length||end.state!=='result')throw Error('play');
 }finally{await b.close()}
})()
