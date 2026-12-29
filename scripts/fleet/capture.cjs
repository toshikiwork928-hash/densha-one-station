/** 同一のVite、WebGL 2と撮影条件で実ゲームの車両を撮る。ブラウザは外部の検査用。
 * QA_URL=http://127.0.0.1:5173/ QA_OUT=... node scripts/fleet/capture.cjs
 * 監査ではユニットを単独で展示。運行可能な編成とは区別する。
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const env = process.env;
const {chromium} = require(require.resolve('playwright-core',{paths:[path.resolve(env.QA_TOOLS||'.')]}));
const out = env.QA_OUT || 'node_modules/.cache/fleet-captures';
const url = new URL('inspect-fleet.html',env.QA_URL||'http://127.0.0.1:5173/').href;
const audit = [
  ['8300','commuter-new',4], ['7100','commuter-old',4], ['7169','commuter-7100-restored',4],
  ['50000','limited',6], ['2300','commuter-2300',2], ['10000','southern-10000',4],
  ['9000','commuter-9000',6], ['12000','southern-12000',4], ['8000','commuter-8000',4],
  ['1000','commuter-1000',6], ['2000','commuter-2000',2], ['6300','commuter-6300',4],
  ['30000','limited-30000',4], ['jr225','rapid',4], ['jr281','haruka',9],
].map(([id,kind,count])=>({id,units:[count],kinds:[kind],operator:id.startsWith('jr')?'JR':'南海'}));
async function capture({forms,inspect,mobile,only}) {
  const model = '/src/world/train-models.ts';
  const script = await (await fetch(model)).text();
  const T = await import(script.match(/import \* as \w+ from "([^"]+\/three\.js[^"]*)"/)[1]);
  const {TRAIN_KINDS,createTrainSet,setTrainNight} = await import(model);
  const {createJrTrain} = await import('/src/world/trains/jr-airport.ts');
  // Vite再読込後の依存には時刻が付く。ゲームと別のWeakMapを参照しない。
  const dependency = path => script.split('"').find(u=>u.split('?')[0]===path) ?? path;
  const {placeIntercarGangway,disposeIntercarGangway} = await import(dependency('/src/world/trains/intercar-gangways.ts'));
  const {setHeadSignViewTime} = await import(dependency('/src/world/trains/front-headsign.ts'));
  const {placeCar} = await import('/src/world/emu.ts');
  const {loadSettings,mobileDisplay} = await import('/src/env/settings.ts');
  const check = (v,message)=>{if(!v)throw new Error(message);};
  const settings = loadSettings();
  check(mobileDisplay()===mobile && settings.quality===(mobile?'low':'mid'),'viewport/quality mismatch');
  const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const gl=renderer.getContext(),scene=new T.Scene(),root=new T.Group();
  const sky=new T.HemisphereLight(0xe2efff,0x7a8390,2);
  const sun=new T.DirectionalLight(0xfff1db,3),fill=new T.DirectionalLight(0xc6ddff,1);
  sun.position.set(-12,18,-20); fill.position.set(15,5,8);
  scene.add(root,sky,sun,fill);
  function light(night) {
    scene.background=new T.Color(night?0x263243:0xe4eaee);
    sky.intensity=night?.48:2; sun.intensity=night?.35:3; fill.intensity=night?.16:1;
    setTrainNight(night?1:0); setHeadSignViewTime(0);
  }
  const cars=[];
  // 実際の発光マスクから窓を読む。車体の左右に共用するUV座標。客室窓と扉窓の幅は分ける。
  function runs(closed,roof,y=2.4){
    const canvas=closed.emissiveMap.image, w=canvas.width;
    const row=canvas.getContext('2d').getImageData(0,Math.round(canvas.height*(roof-y)/(roof-1.05)),w,1).data;
    const spans=[];
    for(let x=0;x<w;){
      if(row[4*x]<68){x++;continue;}
      const a=x;
      while(x<w&&row[4*x]>=68)x++;
      if(x-a>3)spans.push([a,x].map(q=>+(40+1120*q/w).toFixed(3)));
    }
    return spans;
  }
  async function shot(name,eye,at,w,h,{ppm,fov,...extra}) {
    if(only && !name.endsWith(only))return;  // 作業中の部分撮影。完成版の枚数検査を通さない。
    const cam=fov?new T.PerspectiveCamera(fov,w/h,.1,500)
      :new T.OrthographicCamera(-w/2/ppm,w/2/ppm,h/2/ppm,-h/2/ppm,.1,100);
    cam.position.set(...eye);cam.lookAt(...at);
    renderer.setSize(w,h,false);
    // ラピートの肩の表示器だけが performance.now() で列車名と行先を交互に出す。
    // 撮影ページの render 中だけ時刻を固定し、両方の状態を同一のカメラで検査する。
    const rapit=inspect&&name.startsWith('50000-');
    for(const phase of rapit?[0,4500]:[undefined]){
      if(rapit)Object.defineProperty(performance,'now',{configurable:true,value:()=>phase});
      try{renderer.render(scene,cam);}
      finally{if(rapit)delete performance.now;}
      check(!gl.isContextLost() && gl.getError()===gl.NO_ERROR,'WebGL '+name);
      await window.record(phase?name+'-dest':name,renderer.domElement.toDataURL(),{eye,at,w,h,ppm,fov,phase,
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...extra});
    }
  }
  // 白い車番が夜の青帯に沈まないか。ゲームの照明を使う固定比較。
  // 候補自体は変更せず、比較対象だけ材質を複製して反射の量を変える。
  async function numberLight(car,paint,key,z,facing){
    const {createLook,computeLook}=await import('/src/env/look.ts');
    const number=car.userData.vehicleNumber;
    const mark=car.getObjectByName('1000-number-front-'+number),ink=mark.material;
    const reference=ink.clone();
    const set=(time)=>{
      if(time==='preview'){
        sky.color.setHex(0xe2efff);sky.groundColor.setHex(0x7a8390);sky.intensity=2;
        sun.color.setHex(0xfff1db);sun.position.set(-12,18,20*facing);sun.intensity=3;
        fill.position.set(15,5,-8*facing);fill.intensity=1;
        renderer.toneMappingExposure=1.05;setTrainNight(0);
      }else{
        const t=computeLook({timeOfDay:time,weather:time==='night'?'rain':'clear',intensity:.6},createLook());
        sky.color.copy(t.hemiSky);sky.groundColor.copy(t.hemiGround);sky.intensity=t.hemiInt;
        sun.color.copy(t.sunColor);sun.position.copy(t.sunDir);sun.intensity=t.sunInt;fill.intensity=0;
        renderer.toneMappingExposure=t.exposure;setTrainNight(t.night);
      }
      scene.background=new T.Color(0x19212d);
      check(ink.envMap&&ink.envMap===paint.envMap&&ink.envMapIntensity===paint.envMapIntensity,key+' reflection');
      check(!ink.emissiveMap&&!ink.emissive.getHex(),key+' unlit paint');
    };
    try{
      for(const time of ['preview','noon','evening','night']){
        set(time);
        const factors=time==='night'&&number==='1002'?[0,.5,1,1.5]:[0,1];
        for(const factor of factors){
          reference.envMap=factor?paint.envMap:null;
          reference.envMapIntensity=paint.envMapIntensity*factor;
          reference.needsUpdate=true;
          mark.material=factor===1?ink:reference;
          await shot(key+'-'+time+'-'+factor+'-reflect',[facing*.75,1.98,z+facing*22],
            [facing*.75,1.98,z+facing*8],720,540,{ppm:420,time,factor,number,amount:mark.material.envMapIntensity});
        }
      }
    }finally{
      mark.material=ink;reference.dispose();set('preview');light(false);
    }
  }
  for(const form of forms) for(const north of form.directions||[true]){
    const order=a=>north?[...a]:[...a].reverse();
    const {id,operator}=form,kinds=order(form.kinds),units=order(form.units);
    const kind=kinds[0],count=units.reduce((a,b)=>a+b,0);
    const name=inspect?id:id+'-'+(north?'N':'W');
    const jr=operator==='JR',dest=jr?(north?'大阪方面':'関西空港'):(north?'なんば':'関西空港');
    const label=form.label||TRAIN_KINDS[kind]?.service;
    const train=jr?createJrTrain(kind,!north,dest,renderer).cars:
      createTrainSet(kind,count,renderer,{units,unitKinds:kinds,nambaFirst:north,dest,label,
        own7100:true,own1000:true,set8000:8008,...form.options});
    const roles=kinds.flatMap((k,i)=>Array(units[i]).fill(k));
    check(count===train.length,name+' count');
    let z=0;
    for(const c of train){
      c.object.position.z=z+c.length/2;z+=c.length;root.add(c.object);placeIntercarGangway(c.object);
    }
    light(false);
    const sea=north?-1:1;
    const front=train[0].object.position.z,rear=train.at(-1).object.position.z;
    for(const [i,c] of train.entries()){
      const o=c.object,shell=o.getObjectByName('train-shell'),body=shell.parent;
      const flip=Math.abs(body.rotation.y)>2;
      const key=name+'-'+(i+1),z=o.position.z,length=c.length-.5,ppm=1120/length;
      shell.geometry.computeBoundingBox();
      const closed=shell.material[0],link=o.getObjectByName('intercar-connection-lod');
      check(!!link===!!i && (!link||link.visible),key+' link');
      c.setDoors(true,'L');
      const doors=shell.material[flip?0:1].userData.passengerDoors||[];
      check(shell.material[flip?1:0]===closed,key+' wrong side');
      c.setDoors(false);
      // 戸窓の青い掲示は高さ2.348–2.480m。ガラスは掲示の上、掲示の影はその高さで測る。
      // 番号と掲示のない比較元では従来の2.4mを使う。
      const is1000=roles[i]==='commuter-1000',withNotices=is1000&&!!o.userData.vehicleNumber;
      const roof=shell.geometry.boundingBox.max.y;
      cars.push({key,operator,kind:roles[i],number:o.userData.vehicleNumber,unit:o.userData.fleetUnit,
        length,flip,link:link?.children[0]?.name,doorCenters:doors.map(d=>+(d.u*1120+40).toFixed(2)),
        lights:is1000?runs(closed,roof,withNotices?2.56:2.4):undefined,
        noticeLights:withNotices?runs(closed,roof,2.4):undefined,
        lettering:body.children.filter(x=>/number|^[0-9]{4,5}$/.test(x.name)).map(x=>x.name),
        displays:body.children.filter(x=>x.name==='side-display').map(o=>o.position.toArray())});
      if(!inspect&&form.near?.includes(o.userData.vehicleNumber)){
        // 1502の斜め正面を比較する長焦点の固定位置。撮影者の実際の焦点距離を示す値ではない。
        const facing=flip?1:-1;
        await shot(key+'-telephoto',[facing*7.304,2.05,z+facing*82.03],[facing*1.72,2.108,z+facing*8],
          1200,800,{fov:3.543});
      }
      if(!inspect&&form.detail?.includes(o.userData.vehicleNumber)){
        const facing=flip?1:-1;
        if(o.getObjectByName('1000-number-front-'+o.userData.vehicleNumber)){
          // 併結面の顔だけは相手を非表示にして採寸。連結の判定は後段の両車表示で行う。
          for(const other of train)other.object.visible=other===c;
          if(only==='-reflect')await numberLight(o,closed,key,z,facing);
          await shot(key+'-front-detail',[0,1.96,z+facing*20],[0,1.96,z+facing*8],940,870,{ppm:280});
          await shot(key+'-cab',[sea*5.1,2.43,z+facing*14.1],[0,2.20,z+facing*8.45],1024,760,{fov:31});
          for(const other of train)other.object.visible=true;
        }
        for(const [side,d] of [['a',sea],['b',-sea]]){
          await shot(key+'-'+side+'-number',[30*d,1.66,z],[0,1.66,z],1040,480,{ppm:395});
        }
      }
      for(const [side,d] of [['a',sea],['b',-sea]]) {
        await shot(key+'-'+side,[30*d,2.57,z],[0,2.57,z],1200,342,{ppm});
      }
    }
    for(const [end,d,z] of [['front',-1,front],['rear',1,rear]]){
      await shot(name+'-'+end,[0,2.25,z+25*d],[0,2.25,z],660,744,{ppm:150});
      await shot(name+'-'+end+'-angle',[14*sea,4.15,z+21*d],[0,2.25,z+4*d],1200,680,{fov:24});
    }
    if(!inspect){
      const first=train[0],side=sea<0?'L':'R';
      for(const [night,open] of [[false,.5],[false,1],[true,0],[true,.5],[true,1]]) {
        light(night);first.setDoors(open>0,side,open);
        await shot(name+'-'+(night?'night':'day')+'-'+open,[sea*30,2.57,front],[0,2.57,front],
          1200,342,{ppm:1120/(first.length-.5),night,open,side});
      }
      light(false);first.setDoors(false);
      for(const joint of form.joints||[2]){
        const pivot=north?joint:train.length-joint;
        check(pivot>0&&pivot<train.length,name+' joint '+joint);
        for(const r of [0,90,-90,230,-230]){
          const grade=Math.abs(r)===90?.055*Math.sign(r):0;
          const y=Math.abs(r)===230?.85*Math.sign(r):0;
          const track=s=>r?new T.Vector3(r*(1-Math.cos(s/r)),grade*s+y*(Math.cos(s/40)-1),r*Math.sin(s/r)):new T.Vector3(0,0,s);
          let start=-train.slice(0,pivot).reduce((a,c)=>a+c.length,0);
          for(const c of train){
            placeCar(c.object,track(start+2.85),track(start+c.length-2.85));
            c.object.updateMatrixWorld();start+=c.length;
          }
          for(const [i,c] of train.entries())if(i)placeIntercarGangway(c.object);
          await shot(name+'-joint'+joint+'-r'+r,[-7.55*(Math.sign(r)||1),3.04,2.8],[0,2.05,0],1060,710,{fov:29,r,grade,y});
          if(!r)await shot(name+'-joint'+joint+'-reverse',[6.4,1.61,-1.9],[0,1.87,0],1060,710,{fov:31,r,grade,y});
        }
      }
    }
    for(const car of train)disposeIntercarGangway(car.object);
    root.clear();
  }
  renderer.dispose();
  return {cars,registered:Object.keys(TRAIN_KINDS).sort(),quality:settings.quality};
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  const inspect=!env.QA_FORMS,mobile=env.QA_LOW==='1';
  const forms=inspect?audit:JSON.parse(fs.readFileSync(env.QA_FORMS,'utf8'));
  const args=env.QA_MESA==='1'?['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']:['--enable-unsafe-swiftshader'];
  const browser=await chromium.launch({executablePath:env.QA_BROWSER,headless:true,args});
  const page=await browser.newPage({locale:'ja-JP',viewport:mobile?{width:844,height:390}:{width:1280,height:720},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
  const report={browser:browser.version(),forms,frames:[],errors:[]};
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.exposeFunction('record',(name,png,info)=>{
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    report.frames.push({name,...info});
    if(report.frames.length%10===0)console.log(report.frames.length,name);
  });
  try {
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'}));
    await page.goto(url);
    const only=env.QA_SUFFIX;
    assert(!only||!inspect,'監査では全画角を撮影してください');
    Object.assign(report,await page.evaluate(capture,{forms,inspect,mobile,only}));
    assert(report.frames.length,'該当する画角がありません');
    if(inspect){
      assert.equal(forms.length,15);
      assert.deepEqual(report.registered,forms.filter(f=>f.operator==='南海').map(f=>f.kinds[0]).sort());
      assert.deepEqual(forms.filter(f=>f.operator==='JR').map(f=>f.kinds[0]).sort(),['haruka','rapid']);
    }
    assert.deepEqual(report.errors,[]);
    assert.equal(new Set(report.frames.map(f=>f.name)).size,report.frames.length);
    console.log(report.cars.length,'cars',report.frames.length,'frames',report.quality);
  } finally {
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
