/**
 * 9000系の比較撮影。Vite上で実際の編成・開扉・表示・連結を使い、同じカメラで記録。
 * QA_URL=http://localhost:5173/ QA_OUT=output/9000 node scripts/qa-9000-sides.cjs
 * 通常メニューでの走行・停車確認は別途行う（docs/9000）。
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright-core', {paths: [path.resolve(process.env.QA_TOOLS || '.')]}));
const root = process.env.QA_URL || 'http://localhost:5173/';
const out = process.env.QA_OUT || 'output/9000';
const browserPath = process.env.QA_BROWSER;
const focus = process.env.QA_FOCUS === '1';
const bends = process.env.QA_BENDS === '1';

// 画像上の閾値と照合値。実装から窓位置を取り直すと、窓落ちや幅の誤りも正解になってしまう。
function verifyGlass(c) {
  const head = c.number.startsWith('95'), what = c.id + '/' + c.number;
  const centers = head ? [148,352,406,610,664,868,922,1126] : [84,289,343,548,602,807,861,1067,1121];
  const doors = head ? [250,508,766,1024] : [186,445,705,964];
  const near = (a,b,delta=1.5) => assert(Math.abs(a-b)<delta,what+' '+a+' ≠ '+b);
  const center = ([l,r]) => (l+r)/2+40;
  const panes = c.light.filter(([l,r])=>r-l>30);
  const leaves = c.light.filter(([l,r])=>r-l<30).slice(head?1:0);
  assert.equal(c.light.length,17,what);
  assert.equal(panes.length,centers.length,what);
  assert.equal(leaves.length,8,what);
  assert.equal(c.open.length,4,what);
  assert.equal(c.display.length,2,what);
  if (head) {
    near(center(c.light[0]),88.5);
    near(c.light[0][1]-c.light[0][0],17);
  }
  panes.forEach((p,i)=>{ near(center(p),centers[i]); near(p[1]-p[0],45.5); });
  doors.forEach((d,i)=>{
    near(40+c.open[i].u*1120,d);
    near(center(leaves[2*i]),d-19.25);
    near(center(leaves[2*i+1]),d+19.25);
  });
  for (const [,y,z] of c.display) {
    near(40+(z/19.5+.5)*1120,head?610.5:602.5);
    near(y,3.158,.005);
  }
}

// 通常の展示生成を使い、単車と編成の切替で増減する車間だけを検査する。
// Sceneのコールバックをテストページで観測する。カメラ・描画・車両データは書き換えない。
async function verifyGallery() {
  const text = await (await fetch('/src/ui/vehicle-preview.ts')).text();
  const T = await import(text.match(/import \* as \w+ from "([^"]+\/three\.js[^"]*)"/)[1]);
  const {createVehiclePreview} = await import('/src/ui/vehicle-preview.ts');
  const check = (value,message) => { if (!value) throw Error(message); };
  const head = ['9501','9001','9002','9502'], tail = ['9509','9009','9010','9510'];
  const kind = 'commuter-9000', none = Array(4).fill('-');
  const cases = [
    ['six',[kind],['9511','9011','9812','9013','9014','9512']],
    ['same',[kind,kind],[...head,...tail]],
    ['mix',[kind,'commuter-new'],[...head,...none]],
    ['southern',[kind,'southern-12000'],[...tail,...none]],
  ];
  const stage = document.createElement('div');
  document.body.appendChild(stage);
  const style = document.createElement('style');
  style.textContent='.vehicle-preview-canvas{width:480px;height:208px}';
  document.head.appendChild(style);
  const renderer = new T.WebGLRenderer();
  const summary = [];
  let preview, scene;
  const previous = T.Scene.prototype.onBeforeRender;
  T.Scene.prototype.onBeforeRender=function(r,s,c,...rest) {
    if (r.domElement.classList.contains('vehicle-preview-canvas') && c.isPerspectiveCamera) {
      preview=r; scene=this;
    }
    return previous.call(this,r,s,c,...rest);
  };
  try {
    for (const namba of [true,false]) {
      let draw;
      const direction=namba?'N':'W', destination=namba?'なんば':'関西空港';
      const ctx = {renderer,state:{state:'title'},route:{id:namba?'shiokaze':'shiokaze-up',stations:[{name:destination}]},
        events:{on(event,fn){if(event==='frame')draw=fn;}}};
      const gallery=createVehiclePreview(ctx);
      for(const [name,types,roster] of cases) {
        const order= list=>namba?list:list.slice().reverse();
        const kinds=order(types), numbers=order(roster), units=types.length===1?[6]:[4,4];
        const key=direction+' '+name;
        gallery.mount(stage,{kind:kinds[0],cars:numbers.length,units,unitKinds:kinds,
          name:name==='southern'?'特急サザン':'空港急行',destination:!namba && name==='southern'?'和歌山港':destination});
        const button=stage.querySelector('[data-view=formation]');
        const click=id=>stage.querySelector('[data-view='+id+']').click();
        const display=full=>{
          if(button.getAttribute('aria-pressed')!==String(full))button.click();
          click('side'); draw();
          check(!preview.getContext().isContextLost(),key+' context lost');
          const marks=[], connections=[];
          scene.traverse(o=>{
            if(o.name==='train-shell')marks.push(o.parent.parent.userData.vehicleNumber||'-');
            if(o.name==='intercar-connection-lod')connections.push(o);
          });
          check(marks.join(',')===(full?numbers:numbers.slice(0,1)).join(','),key+' wrong numbers '+marks);
          check(connections.length===(full?numbers.length-1:0),key+' count '+connections.length);
          return connections;
        };
        display(false);
        let count=0, releases=0;
        const memory=[];
        for (let repeat=0;repeat<3;repeat++) {
          for(const lod of display(true)) {
            check(lod.visible && !lod.autoUpdate && lod.children[0].visible,key+' hidden');
            const geo=lod.children[0].geometry;
            geo.computeBoundingBox();
            check(geo.boundingBox.max.y>3 && geo.boundingBox.min.y<.7,key+' shape');
            count++;
            geo.addEventListener('dispose',()=>releases++);
          }
          memory.push({...preview.info.memory});
          display(false);
          check(releases===count,key+' '+releases+'/'+count+' released');
        }
        summary.push({key,count,releases,memory});
      }
      preview.dispose();
    }
  } finally {
    T.Scene.prototype.onBeforeRender=previous;
    renderer.dispose();
    stage.remove();
    style.remove();
  }
  return summary;
}

async function run() {
  fs.mkdirSync(out, {recursive:true});
  const chromiumArgs = process.env.QA_MESA === '1'
    ? ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist']
    : ['--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({headless:true, executablePath:browserPath, args:chromiumArgs});
  const page = await browser.newPage({locale:'ja-JP', viewport:{width:1200,height:720}, deviceScaleFactor:1});
  const report = {browser:browser.version(), errors:[], frames:[], cars:[]};
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => { if (m.type()==='error') report.errors.push(m.text()); });
  await page.exposeFunction('record', (name, png, info) => {
    fs.writeFileSync(path.join(out, name+'.png'), Buffer.from(png.split(',')[1], 'base64'));
    report.frames.push({name,...info});
    if (report.frames.length%10===0) console.log(report.frames.length, name);
  });
  try {
    // Viteの同一のthreeモジュールを使う。通常アプリを同時起動せず、画角・時刻を固定。
    const url = new URL('qa-9000.html',root).href;
    await page.route(url, r => r.fulfill({contentType:'text/html', body:'<!doctype html><meta charset="utf-8"><title>9000</title>'}));
    await page.goto(url);
    if(process.env.QA_GALLERY==='1') {
      report.gallery=await page.evaluate(verifyGallery);
      assert.equal(report.gallery.length,8);
      for(const {count,releases,memory} of report.gallery) {
        assert.equal(count,releases);
        for(const again of memory.slice(1))assert.deepEqual(again,memory[0]);
      }
      assert.deepEqual(report.errors,[]);
      console.log('preview connections released',report.gallery.reduce((n,c)=>n+c.releases,0));
      return;
    }
    const data = await page.evaluate(async ({focus,bends}) => {
      const model = '/src/world/train-models.ts';
      const source = await (await fetch(model)).text();
      const three = source.match(/import \* as \w+ from "([^"]+\/three\.js[^"]*)"/)[1];
      const T = await import(three);
      const {createTrainSet,setTrainNight} = await import(model);
      const {placeCar} = await import('/src/world/emu.ts');
      const {setHeadSignViewTime} = await import('/src/world/trains/front-headsign.ts');
      const {placeIntercarGangway, disposeIntercarGangway} = await import('/src/world/trains/intercar-gangways.ts');
      const {formationVariants} = await import('/src/route/formation-kinds.ts');
      const renderer = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      const gl = renderer.getContext();
      const scene = new T.Scene();
      const hemi = new T.HemisphereLight(0xe2efff,0x7a8390,2);
      const sun = new T.DirectionalLight(0xfff1db,3);
      const fill = new T.DirectionalLight(0xc6ddff,1);
      const group = new T.Group();
      scene.add(hemi,sun,fill,group);
      const cars = [];
      function light(night) {
        scene.background = new T.Color(night ? 0x263243 : 0xe4eaee);
        hemi.intensity = night?.48:2; sun.intensity = night?.35:3; fill.intensity = night?.16:1;
        sun.position.set(-12,18,-20); fill.position.set(15,5,8);
        setTrainNight(night?1:0); setHeadSignViewTime(0);
      }
      async function shot(name,w,h,cam,at,info={}) {
        renderer.setSize(w,h,false);
        cam.lookAt(...at);
        renderer.render(scene,cam);
        if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) throw Error('WebGL '+name);
        await window.record(name,renderer.domElement.toDataURL(),{w,h,eye:cam.position.toArray(),at,
          calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...info});
      }
      // 19.5mの車体を写真と同じ1120pxに正規化。左右の余白は各40px。
      function side(name,x,z,width=1200,height=342,ppm=1120/19.5,y=2.57) {
        const a=width/ppm/2,b=height/ppm/2;
        const camera = new T.OrthographicCamera(-a,a,b,-b,.1,100);
        camera.position.set(x*30,y,z);
        return shot(name,width,height,camera,[0,y,z],{ppm});
      }
      function front(name,z,facing) {
        const cam = new T.OrthographicCamera(-2.2,2.2,2.48,-2.48,.1,100);
        cam.position.set(0,2.25,z+facing*25);
        return shot(name,660,744,cam,[0,2.25,z]);
      }
      function angle(name,z,facing,x) {
        const cam = new T.PerspectiveCamera(24,1200/680,.1,500);
        cam.position.set(x*14,4.15,z+facing*21);
        return shot(name,1200,680,cam,[0,2.25,z+facing*4]);
      }
      const k = 'commuter-9000';
      const [same,mix] = formationVariants(k,[4,4]);
      const forms = [
        ['six',[6],[k]],
        ['same',[4,4],same],
        ['mix',[4,4],mix],
        ['southern',[4,4],[k,'southern-12000']],
        ['control',[4],['commuter-new']],
        ['reference',[4],[k]], // 単体の9501/9502は前面の不変確認専用。選択肢に数えない。
      ];
      for (const [id,units,types] of forms) for (const nambaFirst of [true,false]) {
        if ((id==='control'||id==='reference')&&(!nambaFirst||bends) || focus && id!=='six') continue;
        const kinds = nambaFirst ? types : [...types].reverse();
        const stocks = kinds.flatMap((k,i)=>Array(units[i]).fill(k));
        const train = createTrainSet(kinds[0],stocks.length,renderer,{
          units,unitKinds:kinds,nambaFirst,label:id==='southern'?'サザン':'空港急行',dest:nambaFirst?'なんば':'関西空港',
        });
        const prefix = id+'-'+(nambaFirst?'N':'W');
        let z=0;
        train.forEach(c=>{
          const o=c.object;
          o.position.z=z+c.length/2; z+=c.length;
          group.add(o); placeIntercarGangway(o);
        });
        light(false);
        const sea = nambaFirst ? -1 : 1;
        if (bends) {
          // 台車位置だけから実走の placeCar で車体・幌を曲げる。継ぎ目を原点に置く。
          const joint = id==='six' ? 2 : 4;
          for (const radius of [90,-90,230,-230]) {
            const steep = Math.abs(radius)===90;
            const grade = (steep ? .055 : 0)*Math.sign(radius);
            const bend = (steep ? 0 : .85)*Math.sign(radius);
            const track = s=>new T.Vector3(radius*(1-Math.cos(s/radius)),
              grade*s+bend*(Math.cos(s/40)-1), radius*Math.sin(s/radius));
            let start = -train.slice(0,joint).reduce((s,c)=>s+c.length,0);
            for(const c of train) {
              placeCar(c.object,track(start+2.85),track(start+c.length-2.85));
              c.object.updateMatrixWorld();
              start+=c.length;
            }
            const camera = new T.PerspectiveCamera(29,1060/710,.1,120);
            camera.position.set((steep?sea:-sea)*7.55,3.04,steep?-2.8:2.8);
            const name = prefix+'-R'+radius;
            await shot(name,1060,710,camera,[0,2.05,0],{radius,grade,bend});
          }
          for(const c of train)disposeIntercarGangway(c.object);
          group.clear();
          continue;
        }
        if (id==='reference') {
          await front('9501-front',train[0].object.position.z,-1);
          await front('9502-front',train.at(-1).object.position.z,1);
          await angle('9501-angle',train[0].object.position.z,-1,-1);
          await angle('9502-angle',train.at(-1).object.position.z,1,-1);
          for (const [i,c] of train.entries()) for (const [name,dir] of [['sea',-1],['hill',1]]) {
            await side(['9501','9001','9002','9502'][i]+'-'+name,dir,c.object.position.z);
          }
          for(const c of train)disposeIntercarGangway(c.object);
          group.clear();
          continue;
        }
        for(const [i,c] of train.entries()) {
          const o=c.object, shell=o.getObjectByName('train-shell');
          if(!shell) throw Error('shell '+prefix+' '+i);
          const m=shell.material[0], body=shell.parent;
          const row={id:prefix,car:i+1,kind:stocks[i],number:o.userData.vehicleNumber,
            flip:Math.abs(body.rotation.y)>2,display:body.children.filter(x=>x.name==='side-display').map(x=>x.position.toArray()),
            gangway:o.getObjectByName('intercar-connection-lod')?.visible,
            cab:o.getObjectByName('9000-folded-gangway')?'folded':o.getObjectByName('9000-flush-gangway')?'flush':null};
          if (stocks[i]===k) {
            // 塗装側の定数を使わず、発光マスクの連続区間を車体長比で記録する。
            const im=m.emissiveMap.image, ctx=im.getContext('2d'), y=Math.floor(im.height*(3.84-2.45)/(3.84-1.05));
            const pixels=ctx.getImageData(0,y,im.width,1).data;
            const segments=[];
            let start;
            for(let j=0;j<=im.width;j++){
              if(pixels[4*j]>32) start??=j;
              else if(start!=null){
                if(j-start>3) segments.push([start,j].map(v=>Math.round(v/im.width*11200)/10));
                start=undefined;
              }
            }
            row.light=segments;
            c.setDoors(true,'L');
            row.open=shell.material[row.flip?0:1].userData.passengerDoors;
            c.setDoors(false);
          }
          cars.push(row);
          for(const [label,dir] of [['sea',sea],['hill',-sea]]) {
            await side(prefix+'-'+(i+1)+'-'+label,dir,o.position.z);
          }
        }
        if (id==='six' || id==='control') {
          const first=train[0].object.position.z, last=train.at(-1).object.position.z;
          if (id==='six' && nambaFirst) {
            // 初稿と同一の狭い画角も残す。比較箇所は側窓と戸口。
            await side('initial-cab',-1,first,1200,330,1120/19.5,2.32);
            await side('initial-mid',-1,train[1].object.position.z,1200,330,1120/19.5,2.32);
          }
          await front(prefix+'-front',first,-1);
          await front(prefix+'-rear',last,1);
          await angle(prefix+'-angle',first,-1,-1);
          await angle(prefix+'-angle2',first,-1,1);
          await angle(prefix+'-back',last,1,-1);
          await side(prefix+'-cab',-1,first-7.4,1100,760,195,2.32);
          await side(prefix+'-end',-1,train[1].object.position.z+10,1100,760,195,2.32);
          await side(prefix+'-display',-1,first+.7,960,530,270,2.86);
          for(const phase of [.5,1]) {
            for(const c of train)c.setDoors(true,'L',phase);
            const key=prefix+(phase===1?'-open':'-half');
            await side(key,-1,first);
            await side(key+'-mid',-1,train[1].object.position.z);
            await side(key+'-detail',-1,first-6.1,940,670,177,2.32);
          }
          light(true);
          await side(prefix+'-night-open',-1,first);
          await side(prefix+'-night-closed',1,train[1].object.position.z);
          for(const c of train)c.setDoors(false);
        } else {
          const joint=train[3].object.position.z+10;
          await side(prefix+'-join',sea,joint,1040,676,142,2.26);
          await side(prefix+'-join2',-sea,joint,1040,676,142,2.26);
        }
        for(const c of train)disposeIntercarGangway(c.object);
        group.clear();
      }
      const driver=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
      renderer.dispose();
      return {cars,driver};
    },{focus,bends});
    Object.assign(report,data);
    if(bends) assert.equal(report.frames.length,focus?8:32);
    else assert.equal(report.cars.filter(x=>x.kind==='commuter-9000').length,focus?12:44);
    assert.deepEqual(report.errors,[]);
    if (process.env.QA_BEFORE !== '1') {
      for (const car of report.cars) if (car.kind==='commuter-9000') verifyGlass(car);
    }
    console.log('captured',report.frames.length,'cars',report.cars.length,report.driver);
  } finally {
    fs.writeFileSync(path.join(out,'survey.json'),JSON.stringify(report,null,2));
    await browser.close();
  }
}
run().catch(e=>{console.error(e); process.exitCode=1;});
