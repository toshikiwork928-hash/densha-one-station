// Run once against the candidate, then replay the exact poses against the base.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('node:assert/strict');
const [port,tag,...routes]=process.argv.slice(2), out=process.env.QA_OUT||'out/trees-survey';
const cache=process.env.QA_CACHE,origin='http://127.0.0.1:'+Number(port);
const focus=process.env.QA_LINKS;
const shore=process.env.QA_SHORE==='1'?require('./mainland-points.json'):null;
const samples=Number(process.env.QA_FRAMES??0);
assert(Number.isInteger(samples)&&samples>=0&&samples<=60);
const probes=focus?fs.readFileSync('docs/vegetation/near.jsonl','utf8').trim().split('\n').map(row=>JSON.parse(row)).slice(0,48):null;
const viewport=focus&&focus!=='phone'?{width:896,height:504}:focus?{width:393,height:758}:{width:352,height:198};
const ids=fs.readFileSync('docs/vegetation/coverage.md','utf8').split('\n').filter(l=>l.startsWith('|')&&l.includes('〜')).map(l=>l.split('|')[1]);
assert.equal(ids.length,48);
fs.mkdirSync(out,{recursive:true});
async function run(route) {
 const prefix=out+'/'+route;
 const replay=!focus&&tag==='base'?JSON.parse(fs.readFileSync(prefix+'.kit.json')).views:null;
 const short=!focus&&route==='namba-izumisano'&&!replay?JSON.parse(fs.readFileSync(out+'/izumisano.kit.json')).views:null;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--disk-cache-size=1048576','--autoplay-policy=no-user-gesture-required']});
 try{
 const p=await browser.newPage({viewport,isMobile:focus==='phone',deviceScaleFactor:1,storageState:{cookies:[],origins:[{origin,localStorage:[{name:'densha.env.v1',value:JSON.stringify({timeOfDay:'noon',weather:'clear',intensity:.6,quality:focus&&focus!=='phone'?'mid':'low'})}]}]}});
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
 const result=await p.evaluate(async({ids,route,replay,short,focus,probes,samples,shore})=>{
  const c=window.__densha,t=c.track,ren=c.renderer,cam=c.camera.clone(),stations=c.route.stations;
  if(c.route.id!==route)throw Error('route '+c.route.id);
  c.actions.selectStage(0);c.actions.startOrRetry();
  ren.setPixelRatio(focus==='phone'?.75:1);ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;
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
  const poses=[],mainland=[];
  if(!focus)for(const {id,a,b,roots} of groups){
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
  if(short||focus){
    const {ROUTES}=await import('/src/route/index.ts');
    const {sectionFrame}=await import('/src/world/section-frame.ts');
    const {buildTrack}=await import('/src/route/track.ts');
    const targets=focus?probes.filter(p=>groups.some(g=>g.id===p.id)&&(shore?[42,43]:[26,27,29,31]).includes(p.id)):short.filter(p=>[26,27].includes(p.id));
    for(const pose of targets){
      const src=ROUTES[pose.route||'izumisano'],from=buildTrack(src),frame=sectionFrame(src,c.route);
      const s=frame.mapS(pose.s),a=from.trackAt(pose.s),b=t.trackAt(s);
      function carry([x,y,z]){
        const l=(x-a.x)*a.rx+(z-a.z)*a.rz,d=((x-a.x)*a.rz-(z-a.z)*a.rx)*(frame.rev?-1:1);
        const p=t.at(s,frame.mapL(l),y-a.y);
        p.x+=b.rz*d;p.z-=b.rx*d;return p.toArray();
      }
      const at=carry(pose.at),to=carry(pose.to);
      poses.push({...pose,s,kind:'sectionFrame',at,to});
      if(focus&&pose.id===26)poses.push({...pose,s,key:'wide',kind:'rail',at:carry(from.at(pose.s-22,1.8,7).toArray()),to,fov:61});
    }
    if(shore){
      const {getTerrain}=await import('/src/world/terrain.ts');
      const f=sectionFrame(ROUTES.airport,c.route),T=getTerrain(c);
      const roots=groups.filter(g=>g.id===42||g.id===43).flatMap(g=>g.roots);
      for(const [q,l] of shore){
        const p=t.at(f.mapS(q),f.mapL(l),0);
        const matches=roots.filter(r=>Math.hypot(r.pt[0]-p.x,r.pt[2]-p.z)<.02);
        mainland.push({q,l,heights:matches.map(r=>r.h),rootsY:matches.map(r=>r.pt[1])});
      }
      // In addition to the two original fixed cameras, see the actual
      // mainland tree line from track level and the park side of the fence.
      const [q,l]=shore[2];
      for(const key of ['rail','park']){
        const s=f.mapS(q),d=f.mapL(l);
        const to=t.at(s,d,0);to.y=T.dryY(s)+T.reliefY(s,d)+2.4;
        const close=key==='park';
        const eye=t.at(f.mapS(q-(close?9:32)),f.mapL(close?l+9:1.5),4.4);
        if(close)eye.y=to.y+4.6;
        poses.push({id:43,key,s,kind:key,at:eye.toArray(),to:to.toArray(),fov:54});
      }
    }
    const firstSouth=samples&&route==='izumisano-misaki';
    if(firstSouth)poses.push({...probes.find(p=>p.id===28),kind:'mapped-grass'});
    if(!shore&&(focus==='pc'||firstSouth)){
      // Existing planted beds, including the drain and the gate. Derive
      // poses from the retained shell, never from the replacement foliage.
      const wanted=route==='izumisano-misaki'?['South_Shell_Hedge','South_Shell_Yard']:['North_Shell_Border','North_Shell_Garden'];
      for(const name of wanted){
        const south=name.startsWith('South_'), id=firstSouth?28:south?31:26;
        const target=poses.find(v=>v.id===id);
        if(!target)continue;
        let best=Infinity,pose;
        c.scene.traverse(o=>{
          if(!o.isInstancedMesh||o.name!==name)return;
          for(let i=0;i<o.count;i++){
            o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
            xyz.setFromMatrixPosition(m);
            const [chain,side]=nearest(xyz),station=groups.find(g=>g.id===id);
            if(firstSouth&&(chain<station.a||chain>=station.b))continue;
            const distance=firstSouth?Math.abs(chain-target.s)*.15+Math.abs(side):
              Math.hypot(xyz.x-target.to[0],xyz.z-target.to[2]);
            if(distance>=best)continue;
            best=distance;
            const local=(x,y,z)=>xyz.clone().set(x,y,z).applyMatrix4(m).toArray();
            const front=name.endsWith('Border');
            const at=south?local(-1.9,2.3,6.8):local(front?3.75:4.9,front?2.1:3.7,2.5);
            const to=south?local(.86,.77,.35):local(0,front?.36:.84,0);
            pose={id,key:name,s:nearest(xyz)[0],at,to,fov:45,kind:'bed'};
          }
        });
        if(pose)poses.push(pose);
      }
    }
    if(focus==='front'){
      // Two sides of the first near road hedge in this service's parcel pass.
      poses.length=0;
      for(const side of [-1,1]){
        poses.push({id:29,key:'gate'+side,s:3176.4,kind:'parcel',
          at:[-918.327+.93*side,1.52,-2999.518+3.89*side],
          to:[-918.327,.62,-2999.518],fov:45});
      }
    }
    if(!poses.length)throw Error('No matching survey location');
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
    let stats;
    if(focus){
      const gl=ren.getContext(),times=[],px=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      // For a dedicated run, warm up twice and measure every pose in isolation.
      if(samples||key==='wide'||id===29)for(let k=samples?-2:0;k<(samples||3);k++){
        const t0=performance.now();ren.render(c.scene,cam);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        if(k>=0)times.push(Math.round(performance.now()-t0));
      }
      const {calls,triangles}=ren.info.render;
      const around=groups.find(g=>g.id===id).roots.filter(r=>Math.abs(r.s-s)<50&&Math.abs(r.l)<(shore?125:40));
      stats={calls,triangles,times,roots:around.length,nearest:Math.min(...around.map(p=>Math.hypot(p.pt[0]-to[0],p.pt[2]-to[2]))),textures:ren.info.memory.textures};
    }
    const image=ren.domElement.toDataURL('image/webp',.91).split(',')[1];
    if(!image||ren.getContext().isContextLost())throw Error('context lost');
    views.push({id,key,s,at,to,fov,kind,draws:[...draws],stats,image});
  }
  return {route,mainland:shore?mainland:undefined,groups:groups.map(g=>({id:g.id,from:g.a,to:g.b,roots:g.roots.length,bushes:g.roots.filter(r=>r.kind==='Canopy_Bush').length})),views};
 },{route,replay,ids,short,focus,probes,samples,shore});
 for(const v of result.views){fs.writeFileSync(prefix+'.'+v.id+'-'+v.key+'.'+tag+'.webp',Buffer.from(v.image,'base64'));delete v.image}
 console.log(new Date(),route,result.views.length,notes,errors);
 assert(!errors.length);
 fs.writeFileSync(prefix+'.'+tag+'.json',JSON.stringify({...result,notes}));
 }finally{await browser.close()}
}
(async()=>{for(const route of routes)await run(route)})().catch(e=>{console.error(e);process.exitCode=1});
