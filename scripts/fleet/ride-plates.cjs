/** 実走画面を組む。QA_ROOT 内の試走名別の PNG と ride.jsonl を使う。
 * QA_PLATES=出力先 node scripts/fleet/ride-plates.cjs [menu|zoom|portrait|drive|pass|platform|rain|night|numbers]
 * night は QA_NIGHT_BEFORE で試作時の rain-n のフォルダも渡す。
 * numbers は QA_PLATFORM_DIGITS で platform-digits.py のCSVを渡す。
 */
const {readFileSync,mkdirSync} = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require(require.resolve('sharp',{paths:[path.resolve(process.env.QA_TOOLS||'.')]}));
const root=process.env.QA_ROOT||'node_modules/.cache/fleet';
const out=process.env.QA_PLATES||'docs/fleet/assets';
const navy='#132c46', ink='#18384c', muted='#476379', wash='#f5f8fa';
const logs = new Map();
function log(id) {
  if(!logs.has(id)){
    const data=readFileSync(path.join(root,id,'ride.jsonl'),'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
    assert.equal(data.at(-1).event,'PASS',id);
    assert.deepEqual(data.at(-1).errors,[]);
    logs.set(id,data);
  }
  return logs.get(id);
}
const state=(id,name)=>{
  const f=log(id).find(r=>r.event==='frame'&&r.name===name);
  assert(f&&!f.lost,id+' '+name);
  return f;
};
function text(x,y,size,word,fill=ink,weight=400) {
  const safe=String(word).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${safe}</text>`;
}
function frame(width,height,title,description){
  const layers=[],parts=[
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><g font-family="Noto Sans CJK JP, sans-serif">
     <rect width="100%" height="100%" fill="${wash}"/><rect width="100%" height="116" fill="${navy}"/>
     <rect y="112" width="100%" height="4" fill="#f3953b"/>`,
    text(24,53,35,title,'#ffffff',700),text(25,93,23,description,'#d2e1eb')];
  async function cell(id,name,x,y,w,h,caption){
    assert(log(id).some(row=>row.event==='saved'&&row.name===name),id+' '+name);
    const im=sharp(path.join(root,id,name+'.png'));
    const size=await im.metadata();
    assert(Math.abs(w/h-size.width/size.height)<.01,id+' '+name);
    const input=await im.resize(w,h,{fit:'contain',background:navy}).png().toBuffer();
    layers.push({left:x,top:y,input});
    parts.push(text(x,y-16,23,caption,ink,700));
  }
  async function pixels(file,left,top,crop,scale,caption,dimensions=[393,850]){
    const image=sharp(file);
    const size=await image.metadata();
    assert.deepEqual([size.width,size.height],dimensions);
    const input=await image.extract(crop).resize(crop.width*scale,crop.height*scale,
      {kernel:sharp.kernel.nearest}).png().toBuffer();
    layers.push({left,top,input});
    if(caption)parts.push(text(left,top-14,23,caption,ink,700));
  }
  async function focus(file,y,crop,caption){
    const image=sharp(file);
    const {width,height}=await image.metadata();
    const w=width===1280?832:844, h=width===1280?468:390, s=w/width;
    assert.equal(s,h/height);
    const rectangle=Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${s*crop.left}" y="${s*crop.top}" width="${s*crop.width}" height="${s*crop.height}"
        stroke="#6affec" stroke-width="2" fill="none"/></svg>`);
    const input=await image.resize(w,h).composite([{input:rectangle}]).png().toBuffer();
    layers.push({left:24,top:y+Math.floor((468-h)/2),input});
    parts.push(text(24,y-14,23,caption,ink,700));
  }
  async function save(tag,footer,lossless=false){
    const file=path.join(out,'1000-'+tag+'.webp');
    parts.push(text(24,height-26,21,footer,muted),'</g></svg>');
    await sharp(Buffer.from(parts.join(''))).composite(layers).webp({quality:91,effort:4,lossless}).toFile(file);
    console.log(file,width,height);
  }
  return {cell,pixels,focus,save};
}

async function numbers(){
  const csv=process.env.QA_PLATFORM_DIGITS;
  assert(csv,'QA_PLATFORM_DIGITS に platform-digits.py で出力した比較表を指定');
  const [header,...rows]=readFileSync(csv,'utf8').trim().split(/\r?\n/);
  assert.equal(header,'run,image,hudDistanceM,hudKmh,position,read,width,height,inkL,inkT,inkR,inkB,pixels');
  assert.equal(rows.length,4);
  const p=frame(1710,2296,'通常試走　ホームから読めた側面の車番',
    '発車した列車の2両目と3両目。左は操作表示を隠した画面に枠を追加。右は枠内の114×66画素を7倍に拡大。');
  for(const [i,row] of rows.entries()){
    const [id,image,...fields]=row.split(',');
    const [d,v,position,no,w,h,x1,y1,x2,y2]=fields.map(Number);
    const pc=i<2;
    assert.equal(id,pc?'ride-pc':'final-same');
    assert.equal(image,'body-13-platform-'+(i%2?50:31));
    assert.deepEqual([w,h],pc?[1280,720]:[844,390]);
    const file=path.join(root,id,image+'.png');
    const crop={left:Math.round((x1+x2)/2)-57,top:Math.round((y1+y2)/2)-33,width:114,height:66};
    const y=176+i*530;
    await p.focus(file,y,crop,(pc?'岸和田　PC・6両':'春木　横画面・8両')+
      '　　発車後 '+d.toFixed(1)+' m　　'+v.toFixed(1)+' km/h');
    await p.pixels(file,888,y,crop,7,position+'両目　'+no+'　　　元画像での文字の範囲 '+(x2-x1)+'×'+(y2-y1)+'画素',[w,h]);
  }
  await p.save('running-numbers','距離・速度は直前の操作画面の値で、上の撮影時には少し進んでいる。右の画像は色、明るさ、傾きを変えていない。',true);
}

async function menu(){
  const p=frame(1754,1980,'車両タブ　進む向きに合わせた先頭車',
    '左は春木から岸和田へ向かう同形式の8両。右は泉大津から羽衣へ向かう8300系との混結。どちらも横画面のタッチ操作。');
  const rows=[['03-selection','車両と両数を選択'],['04-angle','先頭車を斜めから'],
              ['04-side','先頭車の真横'],['05-unit','編成表示を拡大して中央の車間へ']];
  const sets=[['final-same','1702','下り'],['mix-n','1002','上り']];
  for(const [i,[id,head,direction]] of sets.entries()){
    assert.equal(state(id,'07-cab').cars[0].n,head);
    for(const [j,[name,label]] of rows.entries()){
      await p.cell(id,name,24+862*i,176+448*j,844,390,direction+'　'+head+'　　'+label);
    }
  }
  await p.save('menu','編成選択の表示順はなんば寄りから。外観プレビューは進行方向の先頭から。両数、ユニット順、車番は発車時にも確認した。');
}

async function zoom(){
  const p=frame(1754,1980,'6両編成の先頭車　画面の＋ボタンで確認',
    '横844×390。左は和歌山市方の1502、右は難波方の1002。写真はすべて外観プレビューの画面全体。');
  const rows=[['04-front','正面　初期倍率'],['04-front-2','正面　＋を2回'],
              ['04-side-3','側面　＋を3回'],['04-roof','屋根　初期倍率']];
  for(const [i,[id,no]] of [['ride-phone','1502'],['six-n','1002']].entries()){
    assert.equal(state(id,'07-cab').cars[0].n,no);
    for(const [j,[name,label]] of rows.entries()){
      await p.cell(id,name,24+862*i,176+448*j,844,390,no+'　'+label);
    }
  }
  await p.save('zoom','正面は青帯の白文字、側面は腰帯下の紺文字。屋根上は1502にパンタグラフがなく、1002は2基。');
}

async function portrait(){
  const p=frame(1674,1120,'縦画面の外観プレビュー　難波方の1002',
    '393×850のタッチ操作。貝塚から岸和田へ向かう夜の急行で、1000系の6両＋2両を選んだ。');
  const rows=[['04-front','正面'],['04-angle','斜め'],['04-side','真横'],['05-unit','編成中央']];
  assert.equal(state('rain-n','07-cab').cars[0].n,'1002');
  for(const [i,[name,label]] of rows.entries()){
    await p.cell('rain-n',name,24+411*i,182,393,850,label);
  }
  await p.save('portrait','車両タブの外観照明は昼。出発後は選択した区間の時刻と天候に戻る。写真はブラウザでのタッチ操作。');
}

async function drive(){
  const p=frame(2284,2688,'通常試走　岸和田発、貝塚停車までの6両',
    '左はPCのキーボード、右は横画面のタッチ操作。どちらも通常メニューから開始し、時刻送り・制動補助なしで走行。');
  const rows=[
    ['09-clear','岸和田で左側を開く'], ['13-platform-103','発車後の車端と接続'],
    ['16-pass','対向の6892列車と離合'], ['23-arrival-platform','貝塚で左側を開く']
  ];
  for(const [i,[name,label]] of rows.entries()){
    const y=177+i*624;
    await p.cell('ride-pc',name,24,y,1000,563,'中画質　　'+label);
    await p.cell('ride-phone',name,1042,y,1218,563,'軽量　　'+label);
  }
  await p.save('drive','操作画面はそれぞれ1,280×720、844×390から表示倍率だけ調整した。ブラウザのタッチエミュレーションで、物理端末の性能は未確認。');
}

async function platform(){
  const p=frame(1754,1980,'ホームから見た8両　1702を先頭に春木を発車',
    '通常試走の補助画像。元の操作画面の後に表示だけを隠して撮影。乗務員扉と客扉、連結面、腰帯が流れる順に注目。');
  const id='final-same';
  const rows=[
    ['body-09-clear','発車前　左側の客扉を開く'],['body-13-platform-19','約19m　先頭の2両'],
    ['body-13-platform-31','約31m　増結車の窓と戸袋'],['body-13-platform-50','約50m　後ろの6両へ'],
    ['body-13-platform-86','約86m　中間車の窓と腰帯'],['body-13-platform-103','約103m　車端と妻側の幌'],
    ['body-23-arrival-platform','岸和田　右側を開く'],['26-closed','戸閉を確認　操作画面を含む']
  ];
  assert.equal(log(id)[0].fast,false);
  for(const [i,[name,label]] of rows.entries()){
    await p.cell(id,name,24+i%2*862,176+448*Math.floor(i/2),844,390,label);
  }
  await p.save('platform','下りの順序　1702・1032 ｜ 1502・1102・1602・1302・1802・1002。距離は撮影を始める目安で、走行中は撮影の間にも進む。');
}

async function pass(){
  const p=frame(1754,1980,'離合の確認　別の編成と並ぶ場面',
    '時刻送り・制動補助を使った追加試験。左は運転台からの接近、右は前方斜め。画面表示を隠した補助画像。');
  const rows=[
    ['station','6824　忠岡に停車中の1001F','同形式8両で通過'],
    ['mix-w','6892　難波方へ進む1001F','8300系を先頭にした混結下り'],
    ['mix-n','1717　9000系の4両＋4両','1000系を先頭にした混結上り'],
    ['six-n','2137　9000系の6両','1002F単独の上り']
  ];
  for(const [i,[id,caption,note]] of rows.entries()){
    const t=state(id,id==='station'?'16-station':'16-pass'),y=176+i*448;
    const speed='　　自車 '+Math.round(t.kmh)+'、相手 '+Math.round(t.counter.kmh)+' km/h';
    assert.equal(log(id)[0].fast,true);
    await p.cell(id,'body-15-approach',24,y,844,390,caption);
    await p.cell(id,id==='station'?'body-17-joined':'body-17-pass-exterior',886,y,844,390,note+speed);
  }
  await p.save('pass','速度は接近から外部視点へ切り替える間の離合時の読取値。車号は画面の車両と列車の位置が1m以内で一致した組を照合した。');
}

async function rain(){
  const id='rain-n';
  const p=frame(1674,1120,'雨の夜　上り8両のワイパーと離合',
    '縦画面393×850。貝塚から岸和田へ。タッチ操作と時刻送り・制動補助を使った追加試験。');
  const first=state(id,'07-cab'),second=state(id,'07-wiper');
  assert(first.wiper&&second.wiper&&Math.abs(first.pose.phase-second.pose.phase)>.005);
  const items=[['07-cab','貝塚　作動中のワイパー'],['07-wiper','6フレーム以上進めて確認'],
    ['16-pass','1727列車と離合'],['23-arrival-platform','岸和田到着、右側を開く']];
  for(const [i,[name,label]] of items.entries())await p.cell(id,name,24+411*i,182,393,850,label);
  await p.save('rain','いずれも操作画面のまま。位置の変化はワイパーの位相でも確認。実機の性能、降雨時の実車の視認性を検証したものではない。');
}

// 試作の夜行試験と同じホーム定点を比較する。元の画素を整数倍で並べる。
// QA_NIGHT_BEFORE に試作の rain-n のフォルダを指定した場合だけ作る。
async function night(){
  const before=process.env.QA_NIGHT_BEFORE;
  assert(before,'QA_NIGHT_BEFORE に試作時の rain-n の場所を指定してください');
  const draft=readFileSync(path.join(before,'ride.jsonl'),'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
  const runs=[draft,log('rain-n')];
  const raw=[];
  const p=frame(1506,1780,'雨の夜　前照灯の上にある1002',
    '縦393×850の軽量表示。試作と候補で同じ区間を運転し、停車中の車体と青い帯を切り出した。');
  const stations=[['09-clear','貝塚',8,279,151,420],['23-arrival-platform','岸和田',24,279,275,417]];
  for(const [j,[name,where,left,top,x,y]] of stations.entries()){
    const f=state('rain-n',name);
    for(const [i,rows] of runs.entries()){
      assert.equal(rows.at(-1).event,'PASS');
      assert.deepEqual(rows.at(-1).errors,[]);
      const s=rows[0];
      assert.deepEqual([s.width,s.height,s.fast,s.rain,s.meet],[393,850,true,true,'1727']);
      const row=rows.find(r=>r.event==='frame'&&r.name===name);
      const image='body-'+name;
      assert(rows.some(r=>r.event==='saved'&&r.name===image&&r.auxiliary));
      assert.deepEqual([row.cars[0].n,row.station,row.v,row.camera,row.doors],
        ['1002',where,0,'ホーム定点','open']);
      assert.equal(row.fov,f.fov);
      assert.deepEqual(row.view,f.view);
      if(!j)assert.deepEqual([row.look,row.s],[f.look,f.s]);
      const file=path.join(i?path.join(root,'rain-n'):before,image+'.png');
      if(!j)raw.push(await sharp(file).removeAlpha().extract({left:x,top:y,width:90,height:26}).raw().toBuffer());
      const col=24+738*i,r=174+805*j;
      await p.pixels(file,col,r,{left,top,width:360,height:255},2,
        where+'　'+(i?'候補　外板と同じ環境反射':'試作　文字の環境反射なし')+'　　2倍');
      await p.pixels(file,col,r+526,{left:x,top:y,width:90,height:26},8);
    }
  }
  // 発車前のホームだけは、車体の停止位置とカメラの位置・向きが完全に一致している。
  // 雨粒などの差を含み得るため、この記録を後続の他形式で閾値として使わない。
  const dx=[],dy=[];
  for(let k=0;k<90*26;k++){
    if([0,1,2].some(i=>raw[1][k*3+i]-raw[0][k*3+i]>10)){
      dx.push(k%90);dy.push(Math.floor(k/90));
    }
  }
  assert(dx.length,'貝塚の青帯で明るくなった画素がありません');
  console.log('貝塚　差が10を超える画素数と範囲',dx.length,
    [151+Math.min(...dx),420+Math.min(...dy),151+Math.max(...dx),420+Math.max(...dy)]);
  await p.save('night','上は貝塚、下は岸和田。各組の下段は元の90×26画素を8倍で表示。試走ごとに停車位置や雨粒は少し異なる。',true);
}

const jobs={menu,zoom,portrait,drive,platform,pass,rain};
if(process.env.QA_PLATFORM_DIGITS || process.argv[2]==='numbers')jobs.numbers=numbers;
if(process.env.QA_NIGHT_BEFORE || process.argv[2]==='night')jobs.night=night;
async function main(){
  mkdirSync(out,{recursive:true});
  const keys=process.argv[2]?[process.argv[2]]:Object.keys(jobs);
  for(const key of keys)await jobs[key]();
}
main().catch(err=>{console.error(err);process.exitCode=1;});
