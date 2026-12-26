// Run once against the candidate, then replay the exact poses against the base.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
const [port,tag,...routes]=process.argv.slice(2), out=process.env.QA_OUT||'out/trees-survey';
const cache=process.env.QA_CACHE,origin='http://127.0.0.1:'+Number(port);
const ids=fs.readFileSync('docs/vegetation/coverage.md','utf8').split('\n').filter(l=>l.startsWith('|')&&l.includes('〜')).map(l=>l.split('|')[1]);
assert.equal(ids.length,48);
fs.mkdirSync(out,{recursive:true});
async function run(route) {
 const prefix=out+'/'+route;
 const replay=tag==='base'?JSON.parse(fs.readFileSync(prefix+'.kit.json')).views:null;
 const short=route==='namba-izumisano'&&!replay?JSON.parse(fs.readFileSync(out+'/izumisano.kit.json')).views:null;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disk-cache-size=1048576','--autoplay-policy=no-user-gesture-required']});
 try{
 const p=await browser.newPage({viewport:{width:352,height:198},deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'densha.env.v1',value:JSON.stringify({timeOfDay:'noon',weather:'clear',intensity:.6,quality:'low'})}]}]}});
 const errors=[],notes=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280));if(m.text().includes('OSM 景観:'))notes.push(m.text())});
 p.setDefaultTimeout(270000);
 if(cache)await p.route('**/*',async r=>{const url=r.request().url();if(url.startsWith(origin+'/'))return r.continue();const fp=cache+'/'+crypto.createHash('sha256').update(url).digest('hex')+path.extname(new URL(url).pathname);if(!fs.existsSync(fp))return r.abort();await r.fulfill({path:fp,headers:{'access-control-allow-origin':'*','content-type':fp.endsWith('.png')?'image/png':'model/gltf-binary'}})});
 await p.addInitScript(()=>{
   let seed=12127;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
   const timer=setTimeout.bind(window);window.setTimeout=(fn,n,...args)=>timer(fn,n===20000?180000:n,...args);
 });
 console.log(new Date(),tag,route);
 await p.goto(origin+'/?inspect=1&route='+route,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&document.querySelector('.scene-inspector'),null,{polling:250});
 const result=await p.evaluate(async({ids,route,replay,short})=>{
  const c=window.__densha,t=c.track,ren=c.renderer,cam=c.camera.clone(),stations=c.route.stations;
  if(c.route.id!==route)throw Error('route '+c.route.id);
  c.actions.selectStage(0);c.actions.startOrRetry();
  ren.setPixelRatio(1);ren.setSize(352,198,false);cam.aspect=352/198;
  const groups=stations.slice(1).map((b,i)=>{
    const a=stations[i],id=ids.findIndex(s=>s===a.name+'〜'+b.name||s===b.name+'〜'+a.name)+1;
    if(!id)throw Error(a.name+b.name);
    return {id,a:a.stopS,b:b.stopS,roots:[]};
  });
  const xyz=cam.position.clone(),m=cam.matrix.clone(),scale=cam.position.clone();
  const nodes=Array.from({length:Math.ceil(stations.at(-1).stopS/28)+1},(_,i)=>({s:i*28,...t.trackAt(i*28)}));
  const nearest=({x,z})=>{
    let best=Infinity,s=0;
    for(const a of nodes){const d=(a.x-x)**2+(a.z-z)**2;if(d<best){best=d;s=a.s}}
    for(let i=0;i<2;i++){const a=t.trackAt(s);s+=(x-a.x)*a.rz-(z-a.z)*a.rx}
    const a=t.trackAt(s);
    return [s,a.rx*(x-a.x)+a.rz*(z-a.z)];
  };
  c.scene.updateMatrixWorld(true);
  const draws=new Set();
  c.scene.traverse(o=>{
    if(!o.isInstancedMesh||!/^(Canopy_|Koya_Shell_)(Tree|Spire|Bush|Fir|Oak|Needle|Leaves)$/.test(o.name))return;
    const original=o.onBeforeRender;
    o.onBeforeRender=function(...args){draws.add(o.name);return original.apply(this,args)};
    if(!/_(Tree|Spire|Bush)$/.test(o.name))return;
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
      xyz.setFromMatrixPosition(m);scale.setFromMatrixScale(m);
      const [s,l]=nearest(xyz),g=groups.find(z=>z.a<=s&&s<z.b);if(!g)continue;
      const h=scale.y*(o.name.endsWith('Bush')?.93:o.name.endsWith('Tree')?2.15:2.29);
      g.roots.push({s,l,h,pt:xyz.toArray(),kind:o.name});
    }
  });
  const poses=[];
  for(const {id,a,b,roots} of groups){
    if(route==='namba-izumisano'&&![2,3,7,26,27].includes(id))continue;
    const score=q=>Math.abs(Math.abs(q.l)-22)*.33+Math.abs((q.s-a)/(b-a)-.5)*8+Math.max(0,6-q.h)*2+Math.max(0,q.h-13);
    roots.sort((p,q)=>score(p)-score(q));
    const keep=roots.filter(r=>Math.abs(r.l)<320&&r.h>.45);
    const chosen=[];
    for(const r of keep)if(chosen.length<2&&chosen.every(k=>Math.abs(k.s-r.s)>55||Math.abs(k.l-r.l)>20))chosen.push(r);
    const add=(key,s,at,to,fov,kind)=>poses.push({id,key,s,at:at.toArray(),to:to.toArray(),fov,kind});
    if(id===28){
      add('grass',1304,t.at(1288,198,16),t.at(1304,234,0),49,'mapped-grass');
      add('rail',1090,t.at(1070,2,5),t.at(1122,5,2),52,'rail');
    }else if((route==='namba-izumisano'&&id>=26)||!chosen.length){
      const s=(a+b)/2;
      add('rail',s,t.at(s-27,0,8),t.at(s+15,12,1),55,'rail');
    }else for(const [i,r] of chosen.entries()){
      const to=xyz.clone().fromArray(r.pt);to.y+=r.h*.47;
      const eye=xyz.clone().fromArray(r.pt),v=t.trackAt(r.s),side=Math.sign(r.l)||1;
      const d=Math.max(6,Math.min(20,r.h*1.44+4));
      eye.x-=d*(v.rx*.84*side+v.rz*.54);eye.z-=d*(v.rz*.84*side-v.rx*.54);eye.y+=Math.max(3.4,r.h*.92);
      // Roofs or platforms obscure the initial lens in these three samples.
      if([2,3,7].includes(id)&&route==='namba-izumisano'){
        eye.lerp(to,.39);eye.y=to.y+Math.max(10,r.h*1.08);
      }
      add(String(i),r.s,eye,to,53,r.kind);
    }
  }
  // Carry the same short-route camera to the long service using platform
  // centers and track tangents, not an assumed concatenation distance.
  if(short){
    const {ROUTES}=await import('/src/route/index.ts');
    const {sectionFrame}=await import('/src/world/section-frame.ts');
    const {buildTrack}=await import('/src/route/track.ts');
    const src=ROUTES.izumisano,from=buildTrack(src),frame=sectionFrame(src,c.route);
    for(const pose of short.filter(p=>[26,27].includes(p.id))){
      const s=frame.mapS(pose.s),a=from.trackAt(pose.s),b=t.trackAt(s);
      function carry([x,y,z]){
        const l=(x-a.x)*a.rx+(z-a.z)*a.rz,d=(x-a.x)*a.rz-(z-a.z)*a.rx;
        const p=t.at(s,l,y-a.y);
        p.x+=b.rz*d;p.z-=b.rx*d;return p.toArray();
      }
      poses.push({...pose,s,kind:'sectionFrame',at:carry(pose.at),to:carry(pose.to)});
    }
  }
  const views=[];
  for(const v of replay??poses){
    const {id,key,s,at,to,fov,kind}=v;
    c.state.train.s=s-35;c.state.target=groups.findIndex(r=>r.id===id)+1;
    cam.position.fromArray(at);cam.lookAt(xyz.fromArray(to));cam.fov=fov;cam.updateProjectionMatrix();
    c.camera.position.copy(cam.position);c.camera.quaternion.copy(cam.quaternion);c.camera.updateMatrixWorld();
    c.events.emit('frame',{dt:.31,time:1,state:c.state.state});
    c.camera.position.copy(cam.position);draws.clear();
    ren.render(c.scene,cam);
    const image=ren.domElement.toDataURL('image/webp',.91).split(',')[1];
    if(!image||ren.getContext().isContextLost())throw Error('context lost');
    views.push({id,key,s,at,to,fov,kind,draws:[...draws],image});
  }
  return {route,groups:groups.map(g=>({id:g.id,from:g.a,to:g.b,roots:g.roots.length})),views};
 },{route,replay,ids,short});
 for(const v of result.views){fs.writeFileSync(prefix+'.'+v.id+'-'+v.key+'.'+tag+'.webp',Buffer.from(v.image,'base64'));delete v.image}
 console.log(new Date(),route,result.views.length,notes,errors);
 assert(!errors.length);
 fs.writeFileSync(prefix+'.'+tag+'.json',JSON.stringify({...result,notes}));
 }finally{await browser.close()}
}
(async()=>{for(const route of routes)await run(route)})().catch(e=>{console.error(e);process.exitCode=1});
