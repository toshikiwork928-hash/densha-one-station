// Inspect using the game's own scene inspector, fixed track-space points, no HUD.
const {chromium}=require('playwright'),fs=require('node:fs');
const [port,out,scope]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const gate=process.argv[5]==='gate', baseline=gate&&process.env.BEFORE==='1';
const spans=process.argv[5]==='spans';
const quay=process.argv[5]==='quay';
const kino=process.argv[5]==='kino'||quay||spans;
const field=process.argv[5]==='field';
const focus=process.argv[5]==='focus';
const detail=(gate&&!process.env.PHONE)||kino||process.argv[5]==='detail'||focus;
const ramps=process.argv[5]==='ramps';
const land=process.argv[5]==='land';
const pc=land||process.argv[5]==='pc'||detail||ramps;
const views={
 shiokaze:[[5958,-1,-9],[6070],[6490]],
 'izumisano-misaki':[[1140],[2610,1,10],[4244],[6538],[8544,-1,-9],[9646,-1,-9],[12633,-1,-9],[14530,2,19,13,78],[17798],[3195,-1,-9],[8150]],
 'misaki-wakayamako':[[4340],[4950],[7556],[11190],[15028],[14450,3,10],[11944,3,10]],
 airport:[[1940],[4400],[8840],[1328,3,16],[4510,17,2,13,55]]
};
if(field){
 views.shiokaze=[[6070]];
 views['izumisano-misaki']=[1140,2610,4244,6538,8544,9646,12633,14530,17798].map(s=>[s]);
 views['misaki-wakayamako']=[4340,4950,7556,11190,15028].map(s=>[s]);
 views.airport=[[1940],[4400],[8840]];
}
if(pc){
 views['izumisano-misaki'].push([13515,1,118,36,94]);
 views['misaki-wakayamako'].push([15134,12,95,16,42]);
 views.airport.push([1880,-20,-58,21,60]);
}
if(ramps)views.airport=[[2250,139,-14,83,168,5],[2538,-108,1,61,45,6],[2363,1,1,4,87,5]];
if(detail){
 views.airport=[[8977.45,1.83,-.05,2.91,1.55,2.02],[4447.3,-1.35,-3.7,6.58,2.7,7.66],[8982.9,-2.86,-.6,2.68,1.1,2.44]];
}
if(focus){
 views.shiokaze=[[6070],[5958,-1,-9]];
 views['izumisano-misaki']=[[13515,1,118,36,94],[8544,-1,-9]];
 views['misaki-wakayamako']=[[4950],[11190,1,-9,4.1,28],[15134,12,95,16,42],[11280,1,3,3,13,1.25]];
 views.airport=[[8977.45,1.83,-.05,2.91,1.55,2.02],[4447.3,-1.35,-3.7,6.58,2.7,7.66],[8979,4.2,7,3.7,13,3.75]];
}
if(kino)views['misaki-wakayamako']=[[11190,1,-9,4.1,28],[11280,1,3,3,13,1.25],[11217,30,4,1,34,-3.5],[10995,-39,2,7,87,-2],[11415,26,-1,.6,42,-4.2],[11161,1,2,3.7,30,2.1]];
if(quay)views['misaki-wakayamako']=[[4950],[7556],[15134,12,95,16,42],[15147,36,39,1,27,-1],[14250,1,35,4,37,3],[15152,19,45,7,24,1],[15030,0,1,3.4,55,2.15],[4740,1,1,4,44,3]];
if(spans)views.airport=[[2363,1,1,4,87,5],[2470,1,1,4,120,4],[2470,-69,-20,3,57,6],[2503,-10,-33,-3,51,6],[6824,198,228,6,16,4],[4400,0,.3,4,60,3]];
if(gate){
 for(const name of Object.keys(views))delete views[name];
 for(const name of ['airport','airport-up','misaki-wakayamako','misaki-wakayamako-up'])views[name]=[];
}
const outside=process.argv[5]==='outside';
if(outside){
 delete views.airport;delete views.shiokaze;
 for(const key of Object.keys(views))views[key]=[];
}
if(land){
 for(const k of Object.keys(views))delete views[k];
 views[(process.env.PASS?'misaki-wakayamako':process.env.THROUGH?'izumisano-wakayamako':'izumisano-misaki')+(process.env.PHONE?'-up':'')]=[];
 if(scope==='shiokaze')views.shiokaze=[];
 if(scope==='girder')views.girder=[[1154.75,0,0,3.35,38,2.57],[1162,-9,-22,4.4,28,8.8],[1174,7,14,4.7,16,8.5]];
}
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 for(const [name,points] of Object.entries(views)){
 const id=name==='girder'?'izumisano-misaki':name;
 if(process.env.RELEASE==='mobile'&&id!=='airport')continue;
 if(process.env.RELEASE==='pc'&&id==='misaki-wakayamako-up')continue;
 if(scope && scope!=='all'&&!name.includes(scope))continue;
 if(process.env.FIRST_WET&&quay)points.push([11190,1,-9,4.1,28]);
 const p=await b.newPage({viewport:pc?{width:1152,height:648}:{width:800,height:450}});
 if(process.env.LOCAL_ONLY)await p.route('https://**/*',route=>route.abort('blockedbyclient'));
 p.on('pageerror',e=>console.error(e.message));
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,750))});
 await p.addInitScript(quality=>{
 const compile=WebGL2RenderingContext.prototype.compileShader;
 WebGL2RenderingContext.prototype.compileShader=function(shader){compile.call(this,shader);if(!this.getShaderParameter(shader,this.COMPILE_STATUS))console.error(this.getShaderInfoLog(shader))};
 localStorage.setItem('densha.env.v1',JSON.stringify({quality,timeOfDay:'noon',weather:'clear'}));
 const raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=f=>f.name==='loop'&&String(f).includes('healthyFrame')?(window.nextFrame=f,0):raf(f);
 },detail||land&&!process.env.PHONE?'mid':'low');
 console.log('loading',id);
 await p.goto('http://localhost:'+port+'/?inspect=1&route='+id,{timeout:420000});
 await p.waitForFunction(()=>window.__densha?.assetsReady&&window.nextFrame&&document.querySelector('.scene-inspector'),null,{timeout:420000});
 console.log('ready',id,await p.evaluate(()=>[performance.now(),performance.getEntriesByType('resource').reduce((a,x)=>a+x.transferSize,0)]));
 if(id!=="shiokaze")console.log("parts",await p.evaluate(()=>{const count={};__densha.scene.traverse(o=>{if(o.name.startsWith("South_"))count[o.name]=(count[o.name]||0)+o.count});return count}));
 const placed=process.env.PLACED||out+'/placed';
 if(land&&fs.existsSync(placed)){
   const r=await p.evaluate(require('./instance-check.cjs'));
   if(r.route!==id)throw Error(r.route+' instead of '+id);
   fs.writeFileSync(placed+'/'+id+'-'+(process.env.PHONE?'low':'mid')+'.json',JSON.stringify(r));
 }
 if(gate){
   const air=id.startsWith('airport'), reverse=id.endsWith('-up');
   const positions=await p.evaluate(({air,reverse})=>{
     const c=__densha, L=c.track.length;
     const at=air?['泉佐野','りんくうタウン','関西空港']:['紀ノ川','和歌山市'];
     const centre=at.map(name=>{const t=c.route.stations.find(s=>s.name===name);return(t.platform.from+t.platform.to)/2});
     const sign=reverse?-1:1;
     const heads=air?[centre[0]+sign*26,(centre[0]+centre[1])/2,centre[1]-sign*52,
       centre[1]+sign*19,reverse?L-4410:4410,centre[2]-sign*64]:[centre[0]+sign*12,reverse?L-11162:11162,centre[1]-sign*47];
     return heads.map(s=>[s,c.track.pathLat(s),c.track.pathLat(s+38),3.35,38,2.57]);
   },{air,reverse});
   points.push(...positions);
   if(!reverse && !process.env.PHONE)points.push(...(air?[[2503,-10,-33,-3,51,6],[8979,4.2,7,3.7,13,3.75],[4447.3,-1.35,-3.7,6.58,2.7,7.66],[2470,1,1,4,120,4],[1940,106,107,29,42,-3],[8352,91,83,25,45,10]]:[[10995,-39,2,7,87,-2],[11573,8,25,5,24,0]]));
 }
 if(process.env.MIDDLES)await p.evaluate(()=>window.midReview=true);
 if(process.env.JOIN)await p.evaluate(()=>window.joinReview=true);
 if(land&&id==='shiokaze'){
   points.push(...await p.evaluate(()=>[6070,5958].map(s=>[s,__densha.track.pathLat(s),__densha.track.pathLat(s+38),3.35,38,2.57])));
 }else if(land&&scope!=='girder')points.push(...await p.evaluate(()=>{
   const c=__densha,all=c.route.stations;
   const first=all.findIndex(x=>x.name==='泉佐野'),last=all.findIndex(x=>x.name==='みさき公園');
   if(c.route.id.startsWith('misaki-wakayamako')){
     if(window.midReview){
       const centre=t=>(t.platform.from+t.platform.to)/2;
       return all.slice(1).map((t,i)=>{
         const s=(centre(t)+centre(all[i]))/2;
         return [s,c.track.pathLat(s),c.track.pathLat(s+38),3.35,38,2.57];
       });
     }
     const pts=c.route.id.endsWith('-up')?[5758,7930,11560,15205,12670]:[4970,7582,10825,15070,12290];
     return pts.map(q=>{const s=all[0].name==='和歌山港'?c.track.length-q:q;return [s,c.track.pathLat(s),c.track.pathLat(s+38),3.35,38,2.57]});
   }
   if(c.route.id.startsWith('izumisano-wakayamako')&&window.joinReview){
     const rev=first>last;
     const mark=c.route.structures.find(e=>e.kind==='tunnel'&&e.to-e.from>500).from;
     const mid=(all[last].platform.to+all[last].platform.from)/2;
     const track=[mid-146,mid+112,...(rev?[5758,11560,15205]:[4970,10825,15070]).map(q=>rev?mark+5698-q:mark+q-5009)];
     return track.map(s=>[s,c.track.pathLat(s),c.track.pathLat(s+38),3.35,38,2.57]);
   }
   const st=all.slice(Math.min(first,last),Math.max(first,last)+1),mid=t=>(t.platform.from+t.platform.to)/2;
   return st.slice(1).flatMap((b,i)=>{
     const a=st[i];
     return [(mid(a)+mid(b))/2,mid(b)-54].map(s=>[s,c.track.pathLat(s),c.track.pathLat(s+38),3.35,38,2.57]);
   });
 }));
 if(outside)points.push(...await p.evaluate(()=>{
  const st=__densha.route.stations;
  const centre=a=>(a.platform.from+a.platform.to)/2;
  return st.slice(1).flatMap((b,i)=>st[i].name==='紀ノ川'?[]:[[(centre(st[i])+centre(b))/2]]);
 }));
 for(const [width,height,night] of land?(process.env.PHONE?[[393,852,true]]:[[1152,648,false]]):outside?[[640,360,false]]:gate?(process.env.PHONE?[[393,852,false],[393,852,true]]:[[1152,648,false],[1152,648,true]]):kino?[[1152,648,false],[393,852,true]]:field?[[1152,648,false],[320,568,false],[393,852,false],[1152,648,true],[320,568,true],[393,852,true]]:pc?[[1152,648,false]]:[[800,450,false],[320,568,false],[393,852,true]]){
 await p.setViewportSize({width,height});
 await p.waitForFunction(([w,h])=>__densha.renderer.domElement.width===w&&__densha.renderer.domElement.height===h,[width,height]);
 for(const [i,[s,lat=1,llat=2,y=3.7,a=27,ly=2.2]] of points.entries()){
 const key=id+'-'+i+'-'+width+((kino||field||gate||land)&&night?'-rain':'');
 if(land&&process.env.SAMPLE&&!process.env.SAMPLE.split(',').map(Number).includes(i))continue;
 if(gate&&process.env.RELEASE){
  const air=id.startsWith('airport'),up=id.endsWith('-up');
  if(process.env.RELEASE==='mobile'&&(!air||!night||up||![0,2,5].includes(i)))continue;
  if(process.env.RELEASE==='mobile'&&width!==393)continue;
  if(process.env.RELEASE==='pc'&&!air&&(![0,1,2].includes(i)||night&&i!==1))continue;
  if(process.env.RELEASE==='pc'&&air&&!(night?[0,2,3,5].includes(i):up?[2,5].includes(i):[0,2,4,5,6,10,11].includes(i)))continue;
 }
 if(gate&&baseline&&process.env.DECK_ONLY&&i<10)continue;
 if(gate&&process.env.DECK_ONLY&&i!==2&&i!==3&&i<10)continue;
 if(gate&&process.env.KIX_ONLY&&i!==5&&i!==7)continue;
 if(gate&&((night&&i>=(id.startsWith('airport')?6:3))||baseline&&night))continue;
 if(process.env.FIRST_WET && (!night||(i!==0&&!(quay&&i===8))))continue;
 if(fs.existsSync(out+'/'+key+'.jpg')&&!process.env.FIRST_WET)continue;
 const v={s,lat,y,ls:s+a,llat,ly};
 if(kino&&night&&![0,1,5,8].includes(i))continue;
 const data=await p.evaluate(({v,night,width,height})=>{
 const c=__densha;window.__inspectCam=v;
 c.events.emit('envChange',{weather:night?'rain':'clear',timeOfDay:night?'night':'noon',intensity:.6});
 // syncClock resets the train when a title-scene capture changes time of day.
 c.state.train.s=v.s-25;
 const draw=c.renderer.render;c.renderer.render=()=>{};
 try{nextFrame();nextFrame()}finally{c.renderer.render=draw}
 if(night&&c.light.night<.99) for(let n=0;n<60;n++)c.events.emit('frame',{dt:.5,time:(n+1)*.5,state:'title'});
 const t=performance.now();nextFrame();
 const el=c.renderer.domElement;
 if(c.camera.position.distanceTo(c.track.at(v.s,v.lat,v.y))>.01||c.renderer.getContext().isContextLost())throw Error('invalid capture '+JSON.stringify([v,c.camera.position]));
 if(el.width!==width||el.height!==height)throw Error('viewport');
 if(Math.abs(c.state.train.s-(v.s-25))>.002)throw Error('train reset');
 const jpg=el.toDataURL('image/jpeg',.9).split(',')[1],{calls,triangles}=c.renderer.info.render;
 return {trainS:c.state.train.s,jpg,calls,triangles,ms:Math.round(performance.now()-t),light:Math.round(c.light.night*1000)/1000,cam:c.camera.position.toArray(),fov:c.camera.fov};
 },{v,night,width,height});
 const {jpg,...stats}=data;
 fs.writeFileSync(out+'/'+key+'.jpg',Buffer.from(jpg,'base64'));
 fs.appendFileSync(out+'/views.jsonl',JSON.stringify({key,v,...stats})+'\n');
 console.log(key,stats.ms);
 }
 }
 await p.close();
 }
 }finally{await b.close()}
})()
