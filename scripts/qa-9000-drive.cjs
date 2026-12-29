/**
 * 9000系の通常入口試走。Vite の読み取り用計器を使い、操作はキーとタッチで行う。
 * QA_VIEWS=844x390 QA_OUT=output/mobile node scripts/qa-9000-drive.cjs
 * QA_FAST=1 のみ、フレーム間の時刻送りと、既存の QA フックでの制動を使う。
 * QA_FORM=semi は準急4302、southern と southern-up はサザン0603・0546の初停車まで。
 * QA_MEET=1717 または 2137 は上り、2132 は春木停車中の上りと並ぶ下り。
 * QA_SERIES=1000 は6両、6+2、8300混結を検証。QA_MEET=6824 は忠岡停車中、6892・1727 は走行中の同形式。
 * QA_BODY_SHOTS=1 は通常の写真に加え、ホーム定点・離合時に画面表示だけを隠した補助写真を残す。
 * 詳細・検証範囲は docs/9000/qa.md と docs/fleet/qa.md。
 */
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const e = process.env, base = e.QA_URL || 'http://127.0.0.1:5173/';
const {chromium} = require(require.resolve('playwright-core',{paths:[path.resolve(e.QA_TOOLS || '.')]}));
const [width,height] = (e.QA_VIEWS || '1280x720').split('x').map(Number);
const touch = width < 1000, fast = e.QA_FAST === '1', rain = e.QA_RAIN === '1';
const platformSequence = e.QA_DOOR_STEPS==='1' || (!fast && e.QA_DOOR_STEPS!=='0');
const platformRoll = e.QA_PLATFORM_ROLL==='1';
const form = e.QA_FORM || 'six', out = e.QA_OUT || 'output/ride-9000';
const series1000 = e.QA_SERIES === '1000';
const target = series1000 ? 'commuter-1000' : 'commuter-9000', meet=e.QA_MEET || '2194';
const southernUp=form==='southern-up', southern=southernUp||form==='southern';
const semi=form==='semi', sixCars=semi||form==='six', noMeet=semi||southern;
const platformMeet = meet==='2132'||meet==='6824', harukiPair=meet==='2132'||(meet==='2137'&&form==='same');
const peer1000=['6824','6892','1727'].includes(meet);
const north = meet==='1727'||meet==='1717'||meet==='2137'||semi||southernUp;
const trip = {
  semi: {svc:'semiExpress',time:'morning',from:'春木',stop:'忠岡',to:'なんば',stage:'all',start:25500,side:'L',counter:[]},
  southern: {svc:'southern',time:'evening',from:'なんば',stop:'新今宮',to:'泉佐野',stage:'all',start:63600,side:'L',counter:[]},
  'southern-up': {svc:'southern',time:'evening',from:'泉佐野',stop:'岸和田',to:'なんば',stage:'all',start:64740,side:'L',counter:[]},
  '2194': {svc:'airport',time:'evening',from:'春木',stop:'岸和田',to:'貝塚',stage:'19-23',start:64740,side:'R',
    counter:['9501','9001','9002','9502','-','-','-','-']},
  '1717': {svc:'express',time:'evening',from:'泉大津',stop:'羽衣',to:'堺',stage:'10-19',start:65940,side:'L',
    counter:['9510','9010','9009','9509','9502','9002','9001','9501']},
  '2137': {svc:'airport',time:'noon',from:'岸和田',stop:'春木',to:'泉大津',stage:'6-10',start:36925,side:'L',
    counter:['9512','9014','9013','9812','9011','9511']},
  '6892': {svc:'express',time:'evening',from:'岸和田',stop:'貝塚',to:'泉佐野',stage:'21-27',start:66452,side:'L',
    counter:['1001','1801','1301','1601','1101','1501']},
  '1727': {svc:'express',time:'night',from:'貝塚',stop:'岸和田',to:'泉大津',stage:'4-10',start:76560,side:'R',
    counter:['1501','1101','1601','1301','1801','1001']},
  '6824': {svc:'airport',time:'noon',from:'泉大津',stop:'春木',to:'岸和田',stage:'17-21',start:36900,side:'L',
    counter:['1001','1801','1301','1601','1101','1501']},
  '2132': {svc:'airport',time:'noon',from:'泉大津',stop:'春木',to:'岸和田',stage:'17-21',start:36900,side:'L',
    counter:['9501','9001','9002','9502','9509','9009','9010','9510']},
}[noMeet?form:meet];
if(series1000)assert(['six','same','mix'].includes(form));
if(peer1000)assert(series1000);
const permitted = {'6892':['six','same','mix'],'1727':['six','same','mix'],'6824':['six','same','mix'],'1717':['mix'],'2137':['six','same'],'2132':['six']};
// 通常入力で走る1000系6両は、岸和田を出て対向1001Fとすれ違う。
const kishiwadaSix=series1000&&meet==='6892'&&form==='six';
assert(trip && (meet==='2194'||kishiwadaSix||(!noMeet && fast && permitted[meet]?.includes(form))));
assert(!platformRoll || southernUp || kishiwadaSix || (trip.from==='春木'&&!north), '通過中の側面は春木・岸和田下り、泉佐野上りホームで記録する');
const choices = {six:[target],semi:[target],same:[target,target],mix:[target,'commuter-new'],southern:[target,'southern-12000'],
  control:['commuter-new','commuter-new']};
const choice=southern?'southern':form;
assert(Object.hasOwn(choices,choice));
const trace = path.join(out,'ride.jsonl'), start = Date.now();
const errors = [];
function log(event,row={}) {
  const time=Math.round((Date.now()-start)/100)/10;
  const record=JSON.stringify({time,event,...row});
  fs.appendFileSync(trace,record+'\n');
  console.log(record);
}
async function run() {
  fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(trace,'');
  const args=e.QA_MESA==='1' ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'] : [];
  const browser=await chromium.launch({headless:true,executablePath:e.QA_BROWSER,args:[...args,'--enable-unsafe-swiftshader','--lang=ja-JP']});
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,
    locale:'ja-JP',timezoneId:'Asia/Tokyo'});
  p.setDefaultTimeout(360000);
  const issue = message=>{errors.push(message);log('issue',{message});};
  p.on('pageerror',x=>issue(x.message)); p.on('crash',()=>issue('crash'));
  p.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED') issue(r.url()+' '+r.failure()?.errorText);});
  p.on('response',r=>{if(r.status()>=400) issue(r.url()+' '+r.status());});
  p.on('console',m=>{if(m.type()==='error'||/素材 |context lost|GL_INVALID|Shader Error/i.test(m.text())) issue(m.text().slice(0,360));});
  // 既存の静的素材のローカル控えを使う場合も、許可された完全一致 URL だけに応答する。
  const loaded=new Set();
  if(e.QA_CACHE){
    const urls=fs.readFileSync(path.join(e.QA_CACHE,'urls.txt'),'utf8').trim().split(/\r?\n/);
    const files=new Map(urls.filter(url=>/\.(png|glb)$/.test(url))
      .map(url=>[url,fs.readFileSync(path.join(e.QA_CACHE,path.basename(url)))]));
    await p.route('https://cdn.jsdelivr.net/**',r=>{
      const url=r.request().url();
      if(!files.has(url))return r.continue();
      loaded.add(url);
      return r.fulfill({body:files.get(url),status:200,
        contentType:url.endsWith('.png')?'image/png':'model/gltf-binary',headers:{'access-control-allow-origin':'*'}});
    });
  }
  const frames=(n=1)=>p.evaluate(n=>new Promise(resolve=>{
    function tick(){if(--n<=0)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);
  }),n);
  async function shot(name){
    await p.screenshot({path:path.join(out,name+'.png')}); log('saved',{name});
  }
  async function click(selector){
    const b=p.locator(selector).first();
    if(touch)await b.tap();else await b.click();
    log('click',{selector});
  }
  async function key(k,n=1) {
    if(touch) {
      const xy=await p.locator('#touch [data-k="'+k+'"]').evaluate(b=>{
        const r=b.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
        if(!b.contains(document.elementFromPoint(x,y)))throw Error('covered '+b.textContent);
        return [x,y];
      });
      for(let i=0;i<n;i++)await p.touchscreen.tap(...xy);
    } else {
      const keys={up:'ArrowUp',down:'ArrowDown',cam:'KeyV',ats:'KeyA'};
      for(let i=0;i<n;i++)await p.keyboard.press(keys[k]);
    }
    log('input',{k,n,touch});
  }
  const read=(details=false)=>p.evaluate(({details,meet,count,peer1000})=>{
    const c=window.__densha,s=c.state,t=s.train,tr=c.route.stations[s.target];
    const player=c.scene.getObjectByName('playerTrain'), ws=c.env.windshield;
    const q=x=>Math.round(x*1000)/1000;
    const carState=v=>{
      const shell=v.getObjectByName('train-shell');
      const map=shell.material.map(m=>m.userData.doorsOpen?m.userData.passengerDoors.length:0);
      const moving=shell.material.map(m=>m.customProgramCacheKey().startsWith('passenger-doors-v1:'));
      if(Math.abs(shell.parent.rotation.y)>2)map.reverse();
      if(Math.abs(shell.parent.rotation.y)>2)moving.reverse();
      return {n:v.userData.vehicleNumber||null,R:map[0],L:map[1],
        moving:moving[0]?'R':moving[1]?'L':null,
        front:v.getObjectByName('9000-folded-gangway')?'folded':v.getObjectByName('9000-flush-gangway')?'flush':null};
    };
    const cars=details?player.children.map(carState):undefined;
    const mode=()=>document.querySelector('.camera-view-label')?.textContent;
    const counter=count?window.__oncomingDebug().find(m=>m.id===meet&&m.active):null;
    const other=details?c.scene.children.filter(g=>g.visible&&g!==player&&g.children.length===count&&g.getObjectByName(peer1000?'1000-number-side-1001':'9000-folded-gangway')):[];
    const groups=details?other.map(g=>g.children.map(v=>v.userData.vehicleNumber||'-')):undefined;
    // 対向列車の先頭台車間の中点と、実際に描画する編成の先頭車中心を照合。
    // debugの先頭位置は1 m単位。対向列車との離合時だけ許容差を判定する。
    const gap=counter&&details?other.map(g=>q(g.children[0].position.distanceTo(c.track.at(counter.head+10,counter.lat,.38)))):undefined;
    // 春木の2132列車・忠岡の6824列車は停車中の実車体を特定し、上り列車自身の左右で開口を読む。
    const train=(meet==='2132'||meet==='6824')&&gap?.length ? other[gap.indexOf(Math.min(...gap))] : undefined;
    const stand=train&&Math.min(...gap)<1 ? {phase:counter.phase,station:c.route.stations[counter.stop]?.name,
      cars:train.children.map(carState)} : undefined;
    const hud=details?{
      notch:document.querySelector('#notches .on')?.textContent,
      distance:document.querySelector('#distPanel:not([hidden]) #dist')?.textContent,
      route:document.querySelector('#routePanel:not([hidden]) #routeDistance')?.textContent,
      speedLimit:document.querySelector('#limit')?.textContent,
      clock:document.querySelector('#clock')?.textContent,
    }:undefined;
    return {state:s.state,doors:s.doors,left:q(s.dwellT),closing:q(s.doorCloseT),platform:tr?.platform.side,
      station:tr?.name,clock:q(c.route.startClock+s.t),t:q(s.t),s:q(t.s),d:q(tr?.stopS-t.s),v:q(t.v),kmh:q(t.v*3.6),
      notch:t.notch,grade:c.trainEnv.gradePermil,signal:s.signals[s.nextSignal],acc:q(t.acc),adh:c.trainEnv.adhesion,
      nextSignal:c.route.signals?.[s.nextSignal]?.s-t.s,limit:Math.min(c.track.limitAt(t.s),s.sigLimit),ats:s.ats.state,
      camera:c.cameraMode==='cab'?'cab':mode(),frame:c.renderer.info.render.frame,lost:c.renderer.getContext().isContextLost(),
      counter:counter?{id:counter.id,kmh:counter.kmh,d:q(counter.head-t.s),gap,stand}:null,cars,groups,hud,
      ...(details?{stops:s.stops,draws:c.renderer.info.render.calls,triangles:c.renderer.info.render.triangles,
        view:c.camera.position.toArray(),look:c.camera.getWorldDirection(c.camera.position.clone()).toArray(),fov:c.camera.fov,
        wiper:ws?.wiperOn,pose:ws?.pose}:{}),
    };
  },{details,meet,count:trip.counter.length,peer1000});
  const advances={calls:0,hookCalls:0,seconds:0,hookSeconds:0};
  const advance=async(sec,auto=false)=>{
    assert(fast,'通常試走での時刻スキップは禁止');
    await p.evaluate(({sec,auto})=>window.__advance(sec,.05,auto?window.__qa.hook:undefined),{sec,auto});
    advances.calls++;advances.seconds+=sec;
    if(auto){advances.hookCalls++;advances.hookSeconds+=sec;}
  };
  async function save(name){
    await frames(2);
    const row=await read(true);
    log('frame',{name,...row}); assert(!row.lost);
    const notch=row.notch;
    assert.equal(row.hud.notch,notch===-9?'EB':notch<0?'B'+(-notch):notch>0?'P'+notch:'N');
    await shot(name);
    const detailView=row.camera==='ホーム定点'||['15-approach','16-station','16-pass','17-pass-exterior','17-joined'].includes(name);
    if(e.QA_BODY_SHOTS==='1' && detailView){
      // 元のHUDつき画面を先に記録。追加画像は撮影時だけ手前のパネルを隠す。
      // カメラ位置・画質・車体・走行状態はそのまま。時刻は通常試走では少し進む。
      const clean='body-'+name;
      await p.screenshot({path:path.join(out,clean+'.png'),
        style:'body > :not(#c) { visibility: hidden !important; }'});
      log('saved',{name:clean,auxiliary:true});
    }
    return row;
  }
  async function until(test,step,max,auto=false) {
    let r=await read(),last=-1e5;
    const begin=r.t;
    while(!test(r)) {
      assert(r.state!=='result'&&r.t-begin<=max&&!r.lost,'target missed '+JSON.stringify(r));
      if(r.t>=last+4){log('drive',r);last=r.t;}
      if(fast)await advance(step,auto);else await frames(Math.max(1,Math.floor(step/.05)));
      r=await read();
    }
    return r;
  }
  function opened(r) {
    assert.equal(r.state,'dwell'); assert.equal(r.doors,'open'); assert.equal(r.v,0);
    assert(['R','L'].includes(r.platform));
    const opposite=r.platform==='R'?'L':'R';
    for(const [i,car] of r.cars.entries()){
      assert.equal(car[opposite],0);
      const count=southern ? ([1,2,2,1][i-(southernUp?4:0)]??4) : 4;
      assert.equal(car[r.platform],count);
    }
  }
  async function ready(selector) {
    for(let attempt=1;attempt<=3;attempt++){
      await p.locator(selector).waitFor();
      await p.waitForFunction(()=>window.__densha?.assetsReady);
      if(!errors.length||attempt===3||!errors.every(m=>m.startsWith('素材 ')))break;
      log('retry',{attempt,errors:errors.splice(0)});
      loaded.clear(); await p.reload({waitUntil:'domcontentloaded'});
    }
    assert.deepEqual(errors,[]);
    log('loaded',{cached:loaded.size,renderer:await p.evaluate(()=>{
      const gl=window.__densha.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    })});
  }
  async function switchRoute(selector) {
    // 方向と準急を選ぶとページを読み直す。切替ごとに静的素材の読込も確認。
    loaded.clear();
    await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded'}),click(selector)]);
    await ready('#go:enabled');
  }
  async function ride(){
    log('start',{width,height,touch,fast,rain,form,target,meet:noMeet?null:meet,platformSequence,platformRoll,base,browser:browser.version()});
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await ready('[data-line=shiokaze]');
    await click('[data-line=shiokaze]'); await p.locator('#go:enabled').waitFor();
    if(north)await switchRoute('[data-dir=izumisano-namba]');
    await click('#tab-env'); await click('.env-panel [data-k='+trip.time+']');
    if(rain)await click('.env-panel [data-k=rain]');
    await shot('01-settings'); await click('#tab-stage');
    if(semi)await switchRoute('[data-service=semiExpress]');
    else await click('[data-service='+trip.svc+']');
    if(!noMeet){
      await p.locator('[data-range=from]').selectOption({label:trip.from});
      await p.locator('[data-range=to]').selectOption({label:trip.to});
    }
    await shot('02-route'); await click('#tab-car');
    if(southern){
      await click('[data-kind=southern-12000]'); await click('[data-free-kind=commuter-9000]');
    }else{
      await click('[data-kind='+choices[form][0]+']');
      const units=sixCars?'6':series1000?'6+2':'4+4';
      const selector='[data-units="'+units+'"][data-unit-kinds="'+choices[form].join('+')+'"]';
      if(semi){
        assert.equal(await p.locator('#selCars [data-units]').count(),1);
        assert(await p.locator(selector).isDisabled());
        assert.equal(await p.locator(selector).getAttribute('aria-pressed'),'true');
      }else await click(selector);
    }
    await frames(2); await shot('03-selection');
    await click('[data-view=big]');
    const inspectHead=series1000&&form==='six'&&['6892','2137'].includes(meet);
    for(const k of inspectHead?['front','angle','roof','side']:['front','angle','side']){
      await click('[data-view='+k+']');await frames(2);await shot('04-'+k);
      // 先頭車を切り替えるだけで車番に寄れるか、画面の＋ボタンで確認。
      // 視点ボタンと編成切替は本来の操作でズームが戻る。
      if(inspectHead&&(k==='front'||k==='side')){
        for(let i=1;i<=4;i++){
          if(k==='front'&&i===4)break;
          await click('[data-view=in]');
          if(i>=(k==='front'?2:3)){await frames(2);await shot('04-'+k+'-'+i);}
        }
      }
    }
    if(await p.locator('[data-view=formation]').getAttribute('aria-pressed')==='false')await click('[data-view=formation]');
    for(let i=0;i<5;i++)await click('[data-view=in]');
    await frames(2); await shot('05-unit'); await click('[data-view=big]');
    await click('#tab-stage'); await shot('06-ready');
    const sel=await p.evaluate(()=>{
      const c=window.__densha,s=c.state,r=c.route;
      return {route:r.id,svc:c.service.id,units:c.service.units,kinds:c.service.unitKinds??[c.service.kind],
        from:r.stations[s.fromIndex].name,to:r.stations[s.endIndex].name,stage:s.sel.stageId,start:r.startClock+s.t,
        settings:c.envState,quality:JSON.parse(localStorage.getItem('densha.env.v1')||'{}').quality,
        coarse:matchMedia('(pointer: coarse)').matches,shadows:c.renderer.shadowMap.enabled};
    });
    log('selection',sel);
    assert.equal(sel.kinds.includes(target),form!=='control');
    if(form==='mix'||southern)assert.deepEqual([...sel.kinds].sort(),[...choices[choice]].sort());
    assert.deepEqual(sel.units,sixCars?[6]:series1000?(north?[6,2]:[2,6]):[4,4]);
    assert.equal(sel.settings.weather,rain?'rain':'clear');
    assert.equal(sel.settings.timeOfDay,trip.time);
    if(touch){assert.equal(sel.quality,'low');assert(sel.coarse&&!sel.shadows);}
    assert.equal(sel.route,semi?'kishiwada-namba':north?'izumisano-namba':'namba-izumisano');
    assert.equal(sel.from,trip.from); assert.equal(sel.to,trip.to);
    assert.equal(sel.svc,trip.svc); assert.equal(sel.stage,trip.stage); assert.equal(sel.start,trip.start);
    await click('#go'); await p.waitForFunction(()=>window.__densha.state.state==='dwell');
    const cab=await save('07-cab');
    if(rain) {
      assert(cab.wiper);
      await frames(6);
      const s=await save('07-wiper');
      assert(s.wiper && Math.abs(cab.pose.phase-s.pose.phase)>.005);
    }
    await key('cam',2);await until(r=>r.clock>sel.start-17.9,.3,15);
    const first=await save('08-open');opened(first);
    assert.equal(first.cars.length,sixCars?6:8);
    if(e.QA_BEFORE!=='1') {
      const numbers=first.cars.map(v=>v.n||'-').join(',');
      const roster=series1000 ? {
        six:'1502,1102,1602,1302,1802,1002',
        same:'1702,1032,1502,1102,1602,1302,1802,1002',
        mix:'-,-,1502,1102,1602,1302,1802,1002',
      } : {
        six:'9512,9014,9013,9812,9011,9511',
        same:'9510,9010,9009,9509,9502,9002,9001,9501',
        mix:'-,-,-,-,9502,9002,9001,9501',
        southern:'-,-,-,-,9510,9010,9009,9509',
        control:'-,-,-,-,-,-,-,-',
      };
      const numbersW=roster[semi?'six':choice];
      assert.equal(numbers,north?numbersW.split(',').reverse().join(','):numbersW);
    }
    await key('cam',2);opened(await save('09-platform'));
    assert.equal(first.platform,noMeet&&!southernUp?'R':'L');
    if(platformSequence){
      await until(r=>r.left<8,1,18);
      opened(await save('09-clear'));
    }else await key('cam');
    await key('up',9);
    assert.equal((await read()).notch,5);assert.equal((await read()).v,0);
    await until(r=>r.doors==='closing'&&r.closing<1.1,fast?.2:.15,38);
    const closing=await save('10-closing');
    assert.equal(closing.v,0);
    assert(closing.cars.every(x=>x.moving===closing.platform));
    if(platformSequence){
      await until(r=>r.closing<.25,.1,4);
      const shut=await save('10-shut');
      assert.equal(shut.v,0);
      assert(shut.cars.every(x=>!x.L&&!x.R&&!x.moving));
      await key('cam');
    }
    await until(r=>r.state==='run'&&r.v>.25,.3,30);
    assert.equal((await save('11-depart')).doors,'closed');
    await key('cam',2);
    assert((await save('12-exterior')).cars.every(x=>x.R===0&&x.L===0));
    await key('cam',3); await until(r=>r.kmh>14,1,35);
    await key('down',5);assert.equal((await save('13-coast')).notch,0);await key('up',5);
    if(platformRoll){
      // 編成が画面を横切る間も、停車時と同じカメラから車端窓と車間を見る。
      await key('cam',4);
      for(const distance of [19,31,50,86,103]){
        await until(r=>r.s-first.s>=distance,fast?.5:.25,20);
        const side=await save('13-platform-'+distance);
        assert.equal(side.camera,'ホーム定点');
        assert(side.state==='run'&&side.doors==='closed'&&side.kmh>0);
      }
      await key('cam');
    }
    if(kishiwadaSix&&!fast){
      // 岸和田からの通常試走。対向が見える前にキー・タップだけで惰行へ移る。
      await until(r=>r.kmh>61,.25,38);
      await key('down',5);
      const coast=await save('13-coast-main');
      assert.equal(coast.notch,0);
      assert(coast.kmh<coast.limit&&coast.ats==='normal');
    }
    if(noMeet) {
      // サザン上りの自由席は先頭4両。泉佐野から岸和田まで約8kmを通して走る。
      if(fast)await until(r=>r.d<650,southernUp?5:2,southernUp?460:170,true);
      else await until(r=>r.kmh>20,.5,12);
      await save('14-route');
    } else {
      // 補足試験は離合地点まで速度制限に従って走る。春木の2132列車は上りホームで停車中。
      const auto=north||platformMeet||peer1000;
      await until(r=>r.counter&&r.counter.d<200,auto?2:1,auto?175:115,auto);await save('14-counter');
      await until(r=>r.counter&&r.counter.d<60,.35,15,auto);await save('15-approach');
      await until(r=>r.counter&&r.counter.d< -22,.25,14,auto);
      const pass=await save(platformMeet?'16-station':'16-pass');
      assert(pass.counter?.d> -160 && pass.kmh>0);
      if(platformMeet){
        const stopped=pass.counter.stand;
        assert.equal(pass.counter.kmh,0); assert.equal(stopped.phase,'stopped');
        assert.equal(stopped.station,meet==='6824'?'忠岡':'春木');
        assert.deepEqual(stopped.cars.map(x=>x.n),trip.counter);
        assert(stopped.cars.every(x=>x.L===4&&!x.R&&!x.moving));
      }else assert(pass.counter.kmh>0);
      if(e.QA_BEFORE!=='1'){
        const actual=pass.groups.find((g,i)=>pass.counter.gap[i]<1&&g.join(',')===trip.counter.join(','));
        assert(actual,'列車の位置と実際の車号が一致しない');
        if(peer1000){
          const own=pass.cars.map(car=>car.n).filter(Boolean);
          assert(own.length>=6 && actual.every(no=>!own.includes(no)),'自車と対向車に同じ車号');
        }
      }
    }
    // 春木の上屋越しになりやすい前方斜めのほか、後ろからとホーム上からも確認する。
    if(harukiPair){await key('cam');await save('17-chase');await key('cam');}
    else await key('cam',2);
    await save(noMeet?'17-run-exterior':'17-pass-exterior');
    if(platformMeet){
      await until(r=>r.counter&&r.counter.d< -84,.15,12,true);
      await save('17-joined');
    }
    if(harukiPair){await key('cam',2);await save('17-platform');await key('cam');}
    else await key('cam',3);
    await save('18-cab-run');
    if(fast) {
      const notch=(await read()).notch;
      if(notch>-3)await key('down',notch+3);
      assert((await save('19-brake')).notch<0);
      await until(r=>r.d<260,3,240,true); await save('20-inbound');
      await until(r=>r.d<48,.5,85,true); await save('21-stop-guide');
      await until(r=>r.state==='dwell',.3,60,true);
    } else await approach();
    await until(r=>r.state==='dwell'&&r.doors==='open',.2,40);
    if(fast)await advance(1.55);else await frames(33);
    const stop=await save('22-arrival');opened(stop);
    assert.equal(stop.station,trip.stop);assert.equal(stop.platform,trip.side);
    await key('cam',4);opened(await save('23-arrival-platform'));
    await key('cam',3);opened(await save('24-arrival-exterior'));
    if(e.QA_ARRIVAL_ONLY==='1')return;
    if(fast){
      const left=(await read()).left;
      if(left>8)await advance(left-6);
    }else await until(r=>r.left<2,1.5,250);
    await until(r=>r.doors==='closing'&&r.closing<1.05,.15,38);await save('25-close');
    await until(r=>r.doors==='closed',.2,12);await save('26-closed');
  }
  // 通常試走の減速。速度計・残距離・制限の読取値から操作を決める。車両の状態には書き込まない。
  async function approach(){
    let started,last=-1e5;
    const seen=new Set();
    for(;;) {
      const r=await read();
      started??=r.t;
      if(r.state==='dwell')return;
      assert(r.state==='run' && r.t-started<335&&!r.lost&&r.d> -12,JSON.stringify(r));
      if(r.t>=last+4){log('drive',r);last=r.t;}
      const mark=r.notch<0&&!seen.has('19-brake')?'19-brake':r.d<45?'21-stop-guide':r.d<260?'20-inbound':null;
      if(mark&&!seen.has(mark)){seen.add(mark);await save(mark);continue;}
      if(r.ats!=='normal'){if(r.notch> -4)await key('down',r.notch+4);else await key('ats');continue;}
      const km=r.kmh,v=r.v,d=r.d,coast=.018+.00005*v*v+9.81*(r.grade||0)/1000;
      const pace=Math.min(r.limit-4,63);
      const stationSpeed=3.6*Math.sqrt(1.1*Math.max(0,d-.1));
      let goal=Math.min(pace,stationSpeed),want=r.notch;
      if(r.signal==='R'&&r.nextSignal>0)goal=Math.min(goal,3.6*Math.sqrt(Math.max(0,.92*(r.nextSignal-15))));
      if(r.signal==='Y'&&r.nextSignal<380)goal=Math.min(goal,41);
      if(d<.7||(d<8&&v<.18))want=-3;
      else if(stationSpeed<pace+1&&stationSpeed<=goal+2&&km>=goal-2){
        const prediction=Math.max(0,v+(r.acc-coast)*.7),dist=Math.max(.22,d-.05-v*.7);
        // ブレーキ立ち上がり分を見越し、ノッチ境界の近くでは同じ位置を保つ。
        const b=(prediction**2/(2*dist)-coast)/(.15*(r.adh??1));
        if(Math.abs(want+b)>.77)want=-Math.min(8,Math.max(0,Math.round(b)));
      }else if(km>goal+1.3)want=-3;
      else if(km>=goal-1.1)want=0;
      else if(km<goal-4.5)want=5;
      else if(r.notch<0)want=0;
      if(want!==r.notch)await key(want>r.notch?'up':'down',Math.min(10,Math.abs(want-r.notch)));
      else await frames(d>500?14:d>125?7:d>30?3:1);
    }
  }
  try {
    await ride();
    assert.deepEqual(errors,[]);
    if(series1000){
      advances.seconds=+advances.seconds.toFixed(3);
      advances.hookSeconds=+advances.hookSeconds.toFixed(3);
    }
    log('PASS',{errors,loadedFromCache:loaded.size,...(series1000?{advances}:{})});
  } catch(error) {
    log('FAIL',{message:error.stack});try{await shot('failure');}catch{}
    throw error;
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
