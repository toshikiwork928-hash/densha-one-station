// node tools/koya/views.cjs PORT pc|phone base|kit normal|reverse
// QA_CACHE optionally serves the game's own cached train/texture files.
// Suppress inter-frame clock jitter by waiting past MAX_DT before each tick.
const {chromium}=require('playwright'),fs=require('fs'),crypto=require('crypto'),path=require('path'),assert=require('assert/strict');
(async()=>{

const [port,device='pc',tag='kit',mode='normal']=process.argv.slice(2),mobile=device!=='pc',dir=path.join(process.env.QA_OUT||'out/koya',tag)+'-'+device+'-'+mode;
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const cache=process.env.QA_CACHE,origin='http://127.0.0.1:'+Number(port);
try{
const routeId=mode==='reverse'?'mountain-up':'mountain',service='local',quality=mobile?'low':'mid';
const viewport=device==='pc'?{width:960,height:564}:device==='phone'?{width:393,height:852}:{width:844,height:390};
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
await p.goto(origin+'/#line=mountain',{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>window.__densha&&window.tick&&document.querySelector('#go:not([disabled])'),null,{polling:200});
assert(!errors.length);console.log('menu',await p.evaluate(()=>[...document.querySelectorAll('select[data-range]')].map(el=>el.selectedOptions[0]?.textContent)))
await p.screenshot({path:dir+'/menu.png'})
const meta=await p.evaluate(()=>{const c=__densha;document.querySelector('#go').click();return {mark:c.route.structures.find(e=>e.kind==="bridge"&&e.to-e.from>350)?.from,bridge:c.route.stations.find(s=>s.name==="紀伊神谷")?.stopS,route:c.route.id,stops:c.route.stations.map(i=>[i.name,i.stopS]),s:c.state.train.s,mode:c.state.state,car:c.service.kind,gl:c.renderer.getContext().getParameter(7937),camera:c.camera.aspect,shadows:c.renderer.shadowMap.enabled,env:c.envState}});
meta.load=Date.now()-started;console.log(meta);assert(meta.mark>0);assert.equal(meta.mode,'dwell');
const stats=[];
await p.evaluate(()=>{window.c=window.__densha;window.ren=c.renderer;window.t=c.track;window.s=c.state;window.gl=ren.getContext();window.sync=()=>gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));window.cam=c.camera.clone();window.cycle=()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV'}));dispatchEvent(new KeyboardEvent('keyup',{code:'KeyV'}))};__advance(5);for(let i=0;i<9&&c.cameraMode!=='cab';i++)cycle()});
// Re-establish the real camera and frustum after the time-compressed run.
// Render no intermediate image. The captured tick uses the restored WebGLRenderer.
const settle=()=>p.evaluate(()=>{const draw=ren.render;try{ren.render=()=>{};tick()}finally{ren.render=draw}})
const capture=async(name,pose,opts={})=>{
 const a=await p.evaluate(({pose,opts})=>{
 const start=performance.now();
 if(opts.env){const [timeOfDay,weather]=opts.env; c.events.emit('envChange',{timeOfDay,weather,intensity:.72});__advance(5,.1)}
 if(opts.pos!==undefined){
 if(c.cameraMode==='cab')cycle();
 s.train.s=opts.pos-4;s.target=opts.target??s.target;c.camera.position.copy(t.pathAt(...pose[0]));c.camera.lookAt(t.pathAt(...pose[1]));c.camera.updateMatrixWorld();__advance(.08,.04)
 }
 if(opts.skip)return null;
 if(opts.cycle)cycle();
 if(pose){
  const [eye,look,fov]=pose; cam.position.copy(t.pathAt(...eye));cam.lookAt(t.pathAt(...look));cam.fov=fov;cam.updateProjectionMatrix();ren.render(c.scene,cam)
 }else tick();
 sync();const ms=performance.now()-start;const use=pose?cam:c.camera;
 return {ms,api:{...ren.info.render},mem:{...ren.info.memory},programs:ren.info.programs.length,env:c.envState,eye:use.position.toArray(),fov:use.fov,s:s.train.s,doors:s.doors,mode:s.state,lost:gl.isContextLost(),png:ren.domElement.toDataURL().split(',')[1]}
 },{pose,opts});if(!a)return;const {png,...row}=a;stats.push({name,...row});console.log(name,Math.round(row.ms),row.api.calls,row.api.triangles,row.s,row.env.weather);fs.writeFileSync(dir+'/'+name+'.png',Buffer.from(png,'base64'));if(!pose)await p.screenshot({path:dir+'/'+name+'-hud.png'});fs.writeFileSync(dir+'/stats.json',JSON.stringify({meta,stats,errors},null,2));
};

const rev=mode==='reverse',map=u=>rev?meta.mark+1230-u:meta.mark+u-820;
const motion=[];
const advance=async target=>{
 const a=await p.evaluate(target=>{
 const rows=[]; const row=()=>({s:s.train.s,v:s.train.v,n:s.train.notch,mode:s.state,door:s.doors,t:s.t,ats:s.ats.state,cam:c.cameraMode});
 const key=code=>{dispatchEvent(new KeyboardEvent('keydown',{code}));dispatchEvent(new KeyboardEvent('keyup',{code}))};
 rows.push(row());for(let k=0;k<1800&&s.doors!=='closed';k++)__advance(.5);rows.push(row());
 if(s.train.v<1)for(let k=0;k<12&&s.train.notch<4;k++)key('ArrowUp');
 for(let k=0;k<380 && s.train.s<target;k++){
   if(s.train.v>=10.6&&s.train.notch>0)key('KeyN');
   if(s.train.v<9.6&&s.train.notch===0)key('ArrowUp');
   if(s.ats.state==='warn')key('KeyA');__advance(.5);rows.push(row())
 }
 return rows
 },target);motion.push(...a);console.log('motion',target,a.at(-1));fs.writeFileSync(dir+'/journey.json',JSON.stringify(motion,null,2));assert(a.at(-1).s>=target);
};
const size=async (d,w=393)=>{
 if(mobile)await p.setViewportSize({width:w,height:w===320?693:852});
 await p.evaluate(d=>{ren.setPixelRatio(d);ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()},d)
};
await size(mobile?.75:1);
// Serial renderer-only comparison. Same train and scene at each viewpoint.
// The readback forces completion. Exclude warmup, PNG encoding and travel.
if(process.env.QA_PROFILE){
 assert(mobile&&!rev);
 const profile=[];
 await advance(meta.s+120);await settle();
 for(const q of [2315,5105,6940,7530]){
  const side=q===7530;
  await capture('profile'+q,[[q,0,side?4.5:3.28],[q+(side?24:50),side?-20:0,side?1.8:2.32],70],{pos:q});
  const data=await p.evaluate(()=>{
   const times=[];
   for(let j=0;j<6;j++){
    const t0=performance.now();ren.render(c.scene,cam);sync();
    if(j>0)times.push(performance.now()-t0);
   }
   return {times,calls:ren.info.render.calls,triangles:ren.info.render.triangles,
           textures:ren.info.memory.textures,lost:gl.isContextLost(),eye:cam.position.toArray()};
  });
  assert(!data.lost);profile.push({q,...data});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/profile.json',JSON.stringify(profile,null,2));
 return;
}
if(process.env.QA_OUTSIDE)await advance(meta.s);
else for(const step of [120,310,515]){
 await advance(meta.s+step);await p.waitForTimeout(90);await settle();await p.waitForTimeout(90);await capture('drive'+step)
}
await size(mobile?.75:.82)
const obs=[
 ['A',763,2315,1250,2180],['B',2655,4660,3070,4190],['C',5105,6680,5594,6440],['D',6940,8390,7530,8220]];
const views=[];
const go=(name,q,l=0,front=50,h=3.28,end=2.32,off=0)=>views.push([name,[map(q),off,h],[map(q)+front,l,end],mobile?70:54]);
for(const [k,q,t,left,right]of obs){
 go(k+'a',rev?q+130:t);go(k+'b',rev?t-120:q);
 go(k+'l',left,-20,24,4.5,1.8);go(k+'r',right,20,21,4,1.3);
}
go('portal',rev?2941:2659);go('short',rev?8185:7665);
go('cross',rev?6639:6598);go('river',rev?1250:790);
go('terminal',rev?8550:8490,3,27);
go('kamiya',rev?6865:6746,4,28);
if(!mobile){go('truss',994,0,38,2,-3,38);go('ravine',5628,0,20,3,-2,-21);}
if(process.env.QA_CANOPY){
 const focus=['Aa','Ar','Bb','Br','Cb','Cr','Db','Dl','portal','terminal','kamiya'];
 for(let i=views.length-1;i>=0;i--)if(!focus.includes(views[i][0]))views.splice(i,1);
 if(rev){
  const [e,l]=await p.evaluate(([x,y])=>[t.pathLat(x),t.pathLat(y)],[map(8558),map(8583)]);
  go('eave2',8558,(mobile?-26:-11)-l,-25,5.7,5.64,(mobile?-26:-16)-e);
 }else go('kudo',2420,-3.95,5,3.05,2.94,1.1);
}
for (const [k,q,t] of obs)go(k+'night',rev?q+137:t-9);
go('rainportal',rev?2941:2659);
if(process.env.QA_STATIONS){
 if(rev||mobile)throw Error('supplementary station study uses PC normal');
 const [side,offset]=await p.evaluate(async()=>{
   const T=(await import('/src/world/terrain.ts')).getTerrain(c);
   return [T.yards.find(y=>y.kind==='loop').side,t.pathLat(4736)]
 });
 views.length=0;
 go('kudo',2420,-3.95,5,3.05,2.94,1.1);
 go('koya',4727,side*11.3-offset,9,3.62,2.35,-offset);
 go('kiikami',6800,3.95,5,3.05,2.94,-1.1);
 go('goku',8557,-11-offset,26,4.66,5.7,-offset);
}
if(process.env.QA_OUTSIDE){
 if(!rev||mobile)throw Error('supplementary exterior views use PC reverse');
 views.length=0;
 const [e,l]=await p.evaluate(([x,y])=>[t.pathLat(x),t.pathLat(y)],[map(8558),map(8583)]);
 // The first interior shot from 8557 m was occluded by a roof.
 go('eave',8558,11-l,-25,5.7,5.64,16-e);
 go('eave2',8558,-11-l,-25,5.7,5.64,-16-e);
 for(const [id,q] of [['A',2505],['B',4890],['C',6945],['D',8465]])go(id+'day',q);
 for(const [id,q] of [['A',2505],['B',4890],['C',6945],['D',8465]])go(id+'night',q);
}
for(const [name,eye,look,fov] of views){
 if(name==='Anight'&&mobile)await size(.75,320)
 await capture(name,[eye,look,fov],{pos:eye[0],env:name==='Anight'?['night','rain']:undefined})
}
console.log('scene',await p.evaluate(()=>{const names={};c.scene.traverse(o=>{if(/^(Koya_|South_|Kyoshi|Kada)/.test(o.name))names[o.name]=(names[o.name]||0)+(o.count||1)});return names}))
async function inspect(){
 const ctx=window.__densha;
 const {runningLines}=await import('/src/debug/clearance.ts');
 const lines=runningLines(ctx),track=ctx.track,grid=new Map();
 const hash=(x,z)=>Math.floor(x/5)*100000+Math.floor(z/5);
 for(const line of lines){
  for(let s=line.from;s<=line.to+1;s++){
   const q=Math.min(s,line.to),p=track.at(q,line.lat(q),.38);
   // 1 m chainage. Expand the candidate grid by >2.4 m on both sides.
   for(let i=Math.floor((p.x-3)/5);i<=Math.floor((p.x+3)/5);i++)
   for(let j=Math.floor((p.z-3)/5);j<=Math.floor((p.z+3)/5);j++){
    const k=i*100000+j;
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k).push({x:p.x,y:p.y,z:p.z,line,s:q});
   }
  }
 }
 const result={},hits=[],badges=new Set();
 let tested=0,instances=0;
 ctx.scene.updateMatrixWorld(true);
 ctx.scene.traverse(o=>{
  if(!o.isMesh||!(/^(Koya_|South_|station-bench-)/.test(o.name)))return;
  const m=o.matrixWorld.clone(),p=ctx.camera.position.clone(),pos=o.geometry.attributes.position;
  const stats=result[o.name]??={vertices:0,count:0,inside:0};
  for(let index=0;index<(o.isBatchedMesh?o.instanceCount:o.count??1);index++){
   o.getMatrixAt(index,m);m.premultiply(o.matrixWorld);
   const r=o.isBatchedMesh?o.getGeometryRangeAt(o.getGeometryIdAt(index)):{vertexStart:0,vertexCount:pos.count};
   stats.count++;instances++;
   for(let v=r.vertexStart;v<r.vertexStart+r.vertexCount;v++){
    p.fromBufferAttribute(pos,v).applyMatrix4(m);
    if(!Number.isFinite(p.x+p.y+p.z))throw Error('invalid '+o.name);
    stats.vertices++;tested++;
    const cells=grid.get(hash(p.x,p.z));
    if(!cells)continue;
    for(const a of cells){
     if(p.y<a.y-.01||p.y>a.y+4.56||Math.abs(p.x-a.x)>2.3||Math.abs(p.z-a.z)>2.3)continue;
     const t=track.trackAt(a.s);
     const ds=(p.x-t.x)*t.rz-(p.z-t.z)*t.rx;
     if(Math.abs(ds)>.8)continue;
     const s=a.s+ds;
     if(s<a.line.from||s>a.line.to)continue;
     const q=track.trackAt(s),h=p.y-q.y-.38;
     const d=Math.abs((p.x-q.x)*q.rx+(p.z-q.z)*q.rz-a.line.lat(s));
     if(d>=(h<.05?0:h<.4?1.25:h<1.15?1.55:h<=4.5?1.9:0))continue;
     stats.inside++;
     const key=o.name+'-'+a.line.id+'-'+Math.round(s);
     if(!badges.has(key))hits.push({name:o.name,line:a.line.id,s,d,h});
     badges.add(key);break;
    }
   }
  }
 });
 if(!result.Koya_Shell_Sill)throw Error('regional asset not loaded');
 const samples=await (await import('/src/debug/clearance.ts')).checkClearance(ctx,{filter:/(Koya_|South_|station-bench-)/,max:500});
 return {route:ctx.route.id,tested,instances,hits,result,samples};
}

if(tag!=='base'&&!process.env.QA_OUTSIDE){
 const proof=await p.evaluate(inspect);
 proof.fit=await p.evaluate(require("./fit.cjs"));console.log("fit",proof.fit.failures.slice(0,3));
 fs.writeFileSync(dir+'/glb.json',JSON.stringify(proof));
 console.log('checked mesh vertices',proof.tested,'hits',proof.hits.length,'groups',proof.samples.hits.length)
 assert.equal(proof.hits.length,0);assert.equal(proof.samples.hits.length,0);assert.deepEqual(proof.fit.failures,[]);
}
assert(await p.evaluate(()=>!gl.isContextLost()));assert.equal(errors.length,0)
}finally{await browser.close()}})()
