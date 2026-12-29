/** 実メニューからの試走記録、車番、表示中の両編成と扉の整合を検査する。
 * node scripts/fleet/check-rides.cjs QA_ROOT [test ...] > rides.json
 */
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const assert = require('node:assert/strict');
const [root,...selected]=process.argv.slice(2);
assert(root,'QA_ROOT を指定してください');
const cases={
  'ride-pc': ['six','W','6892',false],
  'ride-phone': ['six','W','6892',false],
  'station': ['same','W','6824',true],
  'mix-w': ['mix','W','6892',true],
  'rain-n': ['same','N','1727',true],
  'mix-n': ['mix','N','1717',true],
  'six-n': ['six','N','2137',true],
  'final-same': ['same','W','2194',false],
};
const peer={
  2194:['9501','9001','9002','9502','-','-','-','-'],
  1717:['9510','9010','9009','9509','9502','9002','9001','9501'],
  2137:['9512','9014','9013','9812','9011','9511'],
  6824:['1001','1801','1301','1601','1101','1501'],
  6892:['1001','1801','1301','1601','1101','1501'],
  1727:['1501','1101','1601','1301','1801','1001']
};
const round=n=>+n.toFixed(3);
function run(id){
  assert(Object.hasOwn(cases,id),id);
  const [form,direction,meet,fast]=cases[id];
  const dir=join(root,id);
  const log=readFileSync(join(dir,'ride.jsonl'),'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
  const entries=event=>log.filter(row=>row.event===event);
  const start=log[0],end=log.at(-1),sel=entries('selection')[0];
  assert.equal(start.event,'start');assert.equal(end.event,'PASS',id);
  assert.deepEqual(end.errors,[]);assert.equal(entries('selection').length,1);
  assert.deepEqual([start.width,start.height],id==='ride-pc'?[1280,720]:id==='rain-n'?[393,850]:[844,390]);
  assert.equal(start.touch,id!=='ride-pc');
  const {advances}=end;
  assert(advances,id+' 時刻送りの記録がありません。現行の実走検査で再撮影してください');
  if(fast){
    assert(advances.calls>=advances.hookCalls&&advances.hookCalls>0);
    assert(advances.seconds>=advances.hookSeconds&&advances.hookSeconds>0);
  }else assert.deepEqual(advances,{calls:0,hookCalls:0,seconds:0,hookSeconds:0});
  assert.deepEqual([start.form,start.meet,start.fast,start.target],[form,meet,fast,'commuter-1000']);
  assert.equal(sel.route,direction==='W'?'namba-izumisano':'izumisano-namba');
  assert.equal(sel.quality,start.touch?'low':'mid');
  assert.equal(start.rain,id==='rain-n');
  assert.equal(sel.settings.weather,start.rain?'rain':'clear');
  assert.equal(sel.coarse,start.touch);
  assert.equal(sel.shadows,!start.touch);
  assert.deepEqual(sel.units,form==='six'?[6]:direction==='W'?[2,6]:[6,2]);
  const kinds=form==='mix'?['commuter-1000','commuter-new']:['commuter-1000'];
  assert.deepEqual(sel.kinds,direction==='N'?kinds:kinds.toReversed());
  // 同じ列番でも運転区間・時刻・運転する便を変えていないこと。
  const departure={
    2194:['airport','evening','19-23','貝塚',64740],
    6892:['express','evening','21-27','泉佐野',66452],
    6824:['airport','noon','17-21','岸和田',36900],
    1727:['express','night','4-10','泉大津',76560],
    1717:['express','evening','10-19','堺',65940],
    2137:['airport','noon','6-10','泉大津',36925],
  }[meet];
  assert.deepEqual([sel.svc,sel.settings.timeOfDay,sel.stage,sel.to,sel.start],departure);
  if(start.rain)assert.equal(sel.settings.intensity,.6);
  const roster=['1002','1802','1302','1602','1102','1502'];
  if(form==='same')roster.push('1032','1702');
  if(form==='mix')roster.push('-','-');
  if(direction==='W')roster.reverse();
  const byName=Object.fromEntries(entries('frame').map(f=>[f.name,f]));
  assert.equal(Object.keys(byName).length,entries('frame').length,'画面記録の重複');
  const imageNames=entries('saved').map(r=>r.name);
  const auxiliary=entries('saved').filter(r=>r.auxiliary);
  assert.equal(imageNames.length,new Set(imageNames).size);
  if(form==='six'){
    const control=entries('click').map(r=>r.selector);
    for(const v of ['front','side']){
      const n=v==='front'?3:4;
      const from=control.indexOf('[data-view='+v+']');
      assert(from>=0);
      assert.deepEqual(control.slice(from+1,from+1+n),Array(n).fill('[data-view=in]'));
      for(const k of [n-1,n])assert(imageNames.includes('04-'+v+'-'+k));
    }
    assert(imageNames.includes('04-roof'));
  }
  for(const name of imageNames){
    assert(/^[\w.-]+$/.test(name));
    const png=readFileSync(join(dir,name+'.png'));
    assert(png.length>1024 && png.subarray(0,8).toString('hex')==='89504e470d0a1a0a',id+' '+name);
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[start.width,start.height],id+' '+name);
  }
  if(auxiliary.length){
    const detailed=['15-approach','16-station','16-pass','17-pass-exterior','17-joined'];
    const expected=entries('frame').filter(f=>f.camera==='ホーム定点'||detailed.includes(f.name));
    assert.deepEqual(auxiliary.map(r=>r.name),expected.map(f=>'body-'+f.name),'補助画面の不足または順序違い');
  }
  for(const f of entries('frame')){
    assert(imageNames.includes(f.name)&&!f.lost,f.name);
    assert.deepEqual(f.cars.map(c=>c.n??'-'),roster,id+' '+f.name);
    // 同じ編成が遠方にもある場合を含む。対象形式と両数で抽出した全候補に自車の車号がないか調べる。
    assert(f.groups.every(g=>g.every(n=>n==='-'||!roster.includes(n))),id+' 自車の番号の再使用 '+f.name);
    assert(f.cars.every(c=>!(c.L&&c.R)));
    if(f.v>0)assert(f.doors==='closed'&&f.cars.every(c=>!c.L&&!c.R&&!c.moving),f.name);
  }
  for(const name of ['08-open','09-platform','09-clear','22-arrival','23-arrival-platform','24-arrival-exterior']){
    const f=byName[name];
    assert(f.state==='dwell'&&f.v===0&&f.doors==='open');
    assert(f.cars.every(c=>c[f.platform]===4&&!c[f.platform==='L'?'R':'L']),name);
  }
  for(const name of ['10-closing','25-close']){
    const f=byName[name];
    assert(f.doors==='closing'&&f.v===0&&f.cars.every(c=>c.moving===f.platform),name);
  }
  for(const name of ['10-shut','26-closed']){
    const f=byName[name];
    assert(f.v===0&&f.cars.every(c=>!c.moving&&!c.R&&!c.L),name);
  }
  assert.equal(byName['26-closed'].doors,'closed');
  assert(byName['11-depart'].v>0 && byName['19-brake'].notch<0);
  const first=byName['08-open'],arrival=byName['22-arrival'];
  const segment={
    2194:['春木','岸和田','R'],6892:['岸和田','貝塚','L'],6824:['泉大津','春木','L'],
    1727:['貝塚','岸和田','R'],1717:['泉大津','羽衣','L'],2137:['岸和田','春木','L'],
  }[meet];
  assert.deepEqual([first.station,arrival.station,arrival.platform],segment);
  assert.equal(first.platform,'L');
  assert.equal(first.station,sel.from);
  const stop=arrival.stops.findLast(s=>s.kind==='stop');
  assert(stop&&Math.abs(stop.err+arrival.d)<.002,JSON.stringify(stop));
  const pass=byName[meet==='6824'?'16-station':'16-pass'];
  const {counter}=pass;
  assert.equal(counter.id,meet);
  assert(Array.isArray(pass.groups)&&pass.groups.length===counter.gap.length,id+' 対向車の記録数と位置の数が違います');
  assert(counter.gap.every(d=>Number.isFinite(d)&&d>=0),id+' 対向車の距離が不正です');
  const index=counter.gap.findIndex(d=>d<1);
  assert.equal(counter.gap.filter(d=>d<1).length,1,id+' 1m以内の列車を特定できません');
  assert.deepEqual(pass.groups[index],peer[meet],id+' 列番と画面上の編成が一致しません');
  assert(pass.kmh>0&&counter.d<0&&counter.d> -160);
  if(meet==='6824'){
    assert.equal(counter.kmh,0);assert.equal(counter.stand.station,'忠岡');
    assert(counter.stand.cars.every(c=>c.L===4&&!c.R&&!c.moving));
  }else assert(counter.kmh>0);
  const inputs=entries('input');
  for(const k of ['up','down','cam'])assert(inputs.some(i=>i.k===k&&i.touch===start.touch));
  if(!fast){
    assert(start.platformRoll);
    assert([...entries('drive'),...entries('frame')].every(r=>r.ats==='normal'),id+' ATS');
    if(meet==='6892')assert.equal(byName['13-coast-main'].notch,0);
    for(const mark of [19,31,50,86,103])assert.equal(byName['13-platform-'+mark].camera,'ホーム定点');
  }
  const cab=byName['07-cab'],wiper=byName['07-wiper'];
  assert.equal(cab.wiper,start.rain);
  if(start.rain)assert(wiper?.wiper&&Math.abs(cab.pose.phase-wiper.pose.phase)>.005);
  const retries=entries('retry');
  assert(entries('issue').every(r=>r.message.startsWith('素材 ')));
  assert.deepEqual(entries('issue').map(r=>r.message),retries.flatMap(r=>r.errors));
  // 上りは方向変更で再読込。出発前のすべての読込が同じ条件で完了しているか。
  const loaded=entries('loaded');
  assert.equal(loaded.length,direction==='N'?2:1);
  assert([0,46].includes(end.loadedFromCache)); // 0 は外部の通常配信を使った場合
  for(const r of loaded)assert.equal(r.cached,end.loadedFromCache);
  return {id,form,direction,fast,advances,viewport:[start.width,start.height],quality:sel.quality,shadows:sel.shadows,
    controls:start.touch?'touch':'keyboard',inputCount:inputs.reduce((v,r)=>v+r.n,0),
    weather:sel.settings.weather,light:sel.settings.timeOfDay,
    wiperPhases:start.rain?[round(cab.pose.phase),round(wiper.pose.phase)]:[],
    stage:sel.stage,service:sel.svc,from:first.station,stop:arrival.station,
    platform:[first.platform,arrival.platform],openDoors:roster.length*4,
    cars:roster,meet,other:pass.groups[index],matchGapM:counter.gap[index],speedKmh:[pass.kmh,counter.kmh],
    otherStop:counter.stand?.station,otherOpenDoors:counter.stand?.cars.length*4||undefined,
    stopErrorM:round(stop.err),delayS:round(stop.delay),screens:imageNames.length,reloads:retries.length,
    cachedAssets:end.loadedFromCache,errors:end.errors,
    platformDraws:[byName['09-clear'].draws,byName['23-arrival-platform'].draws],
    platformTriangles:[byName['09-clear'].triangles,byName['23-arrival-platform'].triangles]};
}
const names=selected.length?selected:Object.keys(cases);
assert.equal(new Set(names).size,names.length);
const results=names.map(run);
console.log('[\n'+results.map(r=>'  '+JSON.stringify(r)).join(',\n')+'\n]');
