/** 1000系の比較用組写真。ゲームのPNGと、写真から読み取った数値だけを使う。
 * QA_ROOT に before, mid, low, ink, faces を置く。QA_DRAFT=1 で試作の画像も出力する。
 * QA_PLATES には出力ディレクトリを指定できる。フォントは Noto Sans CJK JP。
 */
const fs=require('node:fs'), path=require('node:path');
const sharp=require(require.resolve('sharp',{paths:[path.resolve(process.env.QA_TOOLS||'.')]}));
const root=process.env.QA_ROOT||'node_modules/.cache/fleet';
const out=process.env.QA_PLATES||'docs/fleet/assets';
const bg='#e4eaee', navy='#132c46', ink='#18384c', muted='#4b677c', orange='#d66d22', wash='#f5f8fa';
const family='Noto Sans CJK JP, sans-serif';
const svg=(w,h,parts)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h
  +'"><g font-family="'+family+'">'+parts.join('')+'</g></svg>');
const text=(x,y,size,s,color=ink,bold=false)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" font-weight="'+(bold?700:400)+'">'+s+'</text>';
const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
const report=tag=>JSON.parse(fs.readFileSync(path.join(root,tag,'report.json'),'utf8'));
const data=report('mid');
const cols=fs.readFileSync('docs/fleet/1000/observed.csv','utf8').trim().split(/\r?\n/);
const fields=cols.shift().split(',');
const refs=cols.map(line=>Object.fromEntries(line.split(',').map((v,k)=>[fields[k],v])));
const normal=x=>600+(x-600)*1120/1126;
const between=(a,b)=>(a+b)/2;
const base=(part,name)=>path.join(root,part,name+'.png');
const ready=file=>fs.existsSync(file);

function plate(width,height,title,subtitle) {
  const notes=[rect(0,0,width,height,wash),rect(0,0,width,116,navy),rect(0,112,width,4,'#f3953b'),
    text(30,52,36,title,'#ffffff',true),text(31,91,22,subtitle,'#d2e1eb')];
  const layers=[];
  const put=(...args)=>notes.push(text(...args));
  const add=async (file,left,top,width,height,crop,fit='contain')=>{
    let item=sharp(file);
    if(crop) item=item.extract(crop);
    const input=await item.resize(width,height,{fit,background:bg}).png().toBuffer();
    layers.push({input,left,top});
  };
  function stamp(parts,x,y,w,h){layers.push({left:x,top:y,input:svg(w,h,parts)});}
  async function save(name,quality=92){
    const file=path.join(out,name+'.webp');
    await sharp(svg(width,height,notes)).composite(layers).webp({quality,effort:4}).toFile(file);
    console.log(file,width,height);
  }
  return {notes,put,add,stamp,save};
}

async function comparison(){
  const p=plate(2468,1670,'1000系　同じ位置から見る変更前と候補',
    '左は基準 dfd9109　　右は候補　　外板 1,120 px　　海側・難波方が左　　中画質');
  for(const [j,[k,no,desc]] of [[1,'1002','乗務員扉、斜めに上がる帯、パンタ2基'],[2,'1802','両端の客窓、妻間の防止板、補機'],
    [4,'1602','戸袋の掲出と床下の違い'],[6,'1502','反対側の運転台、青い標示と車番']].entries()){
    const y=121+j*386;
    p.put(24,y+31,23,'変更前　'+(k===1||k===6?'両端とも前面1510':'中間車')+'　／　側面の車番なし',muted);
    p.put(1245,y+31,24,no+'　'+desc,ink,true);
    await p.add(base('before','1000-'+k+'-a'),23,y+40,1200,342);
    await p.add(base('mid','six-N-'+k+'-a'),1245,y+40,1200,342);
  }
  await p.save('1000-sides');
}

async function roster(peer=false){
  const prefix=peer?'other':'same';
  const list=data.cars.filter(x=>x.key.startsWith(prefix+'-N-'));
  if(list.length!==8)throw Error('roster');
  const p=plate(2468,3240,(peer?'対向の代表　1001F と 1031F':'自車の代表　1002F と 1032F')+'　両側の照合',
    '左は海側、右は山側。いずれも画面の手前から見た向き　　上から難波方の順　　1両ずつ同じ倍率で切り出し');
  for (const [i,c] of list.entries()){
    const y=119+i*389;
    const direct=refs.some(r=>r.car===c.number);
    p.put(25,y+32,24,c.unit+'　／　'+c.number+'　海側',ink,true);
    p.put(1248,y+32,24,c.number+'　山側',ink,true);
    p.put(1780,y+32,21,direct?'個車写真で照合':'2010年の編成写真で照合',direct?muted:'#974319');
    for(const [k,v] of ['a','b'].entries())await p.add(base('mid',c.key+'-'+v),23+1222*k,y+40,1200,342);
  }
  await p.save('1000-'+(peer?'other':'own'));
}

async function numbers(){
  const p=plate(2010,1450,'車番の入れ方　側面の紺文字と前面の白文字',
    '上は同じ縮尺で切り出した左右の腰板。細い1の字間、裾からの高さを比較　　下は各運転台の白い車番');
  for (const [k,no] of ['1002','1102','1031'].entries()){
    const c=data.cars.find(c=>c.number===no&&/^(same|other)-N/.test(c.key));
    const x=23+k*661;
    p.put(x,163,26,no+(k===0?'　丸い0と2の底辺':k===1?'　細い11を詰める':'　両端が1'),ink,true);
    for(const [j,side] of ['a','b'].entries()){
      await p.add(base('ink',c.key+'-'+side+'-number'),x,181+220*j,647,208,{left:220,top:244,width:600,height:193});
      p.stamp([rect(0,0,75,35,navy),text(13,25,20,j?'山側':'海側','#fff')],x+6,187+220*j,75,35);
    }
  }
  const all=[...data.cars.filter(c=>c.key.startsWith('same-N-')),...data.cars.filter(c=>c.key.startsWith('other-N-'))];
  for(const [i,c] of all.entries()){
    const x=24+245*(i%8),top=i<8?670:862;
    p.put(x,top-14,21,c.number+'　'+c.unit,muted);
    await p.add(base('ink',c.key+'-a-number'),x,top,233,133,{left:326,top:254,width:388,height:222});
  }
  p.put(23,1055,26,'運転台　青帯の上端と灯具の間',ink,true);
  for(const [i,n] of ['1002','1502','1032','1702','1001','1501','1031','1701'].entries()){
    const key=all.find(c=>c.number===n).key;
    const x=24+245*i;
    p.put(x,1104,22,n,muted);
    await p.add(base('faces',key+'-front-detail'),x,1119,233,243,{left:616,top:407,width:204,height:213});
  }
  p.put(24,1411,22,'側面は海側の16両。前面は自車・対向とも6＋2両で難波方から順に並べ、併結中の4面は相手を隠して撮影。',muted);
  await p.save('1000-numbers',96);
}

// 2010年の編成写真。原図内の1両だけを正規化し、ゲーム上の位置を拡大する。
async function panorama(){
  const rows=fs.readFileSync('docs/fleet/1000/panorama.csv','utf8').trim().split(/\r?\n/);
  const labels=rows.shift().split(',');
  const photos=rows.map(l=>Object.fromEntries(l.split(',').map((s,i)=>[labels[i],s])));
  const p=plate(1272,1620,'1101号　対向列車で確かめた字間と窓の位置',
    '外板長1,120px。ゲームの画像に、2010年7月3日の写真から読んだ車番・客窓・戸当たりの位置を重ねた。');
  p.put(36,161,21,'青緑　ガラスの中心　　　橙　扉の戸当たり　　　紺　車番の範囲。左右の小さな点が両端',ink);
  for(const [j,view] of ['sea','hill'].entries()){
    const o=photos.find(r=>r.car==='1101'&&r.view===view);
    const y=233+j*407, factor=1120/(+o.right- +o.left);
    const x=a=>+o.flip?1160-a*factor:40+a*factor;
    p.put(36,y-17,24,(j?'山側　難波方が右':'海側　難波方が左')+'　　　客窓8枚　　戸当たり4か所',ink,true);
    await p.add(base('mid','other-N-5-'+(j?'b':'a')),36,y,1200,342);
    const marks=[];
    for(let k=1;k<=8;k++){
      const u=x(between(+o['w'+k+'L'],+o['w'+k+'R']));
      for(const h of [131,205])marks.push(rect(u-1,h,2,13,'#036475'));
    }
    for(let k=1;k<=4;k++){
      const u=x(+o['d'+k]+.5);
      marks.push(rect(u-1,121,2,21,'#be5506'),rect(u-1,250,2,19,'#be5506'));
    }
    for(const key of ['numL','numR'])marks.push(rect(x(+o[key])-1.5,251,3,4,'#102953'));
    p.stamp(marks,36,y,1200,342);
  }
  p.put(36,1042,26,'中央の車番を拡大　　同じ縮尺の腰板で比較',ink,true);
  for(const [j,[key,title]] of [['same-N-5','1102　　左端で続く2本の1'],
    ['other-N-5','1101　　右端も細い1']].entries()){
    const x=36+j*610;
    p.put(x,1094,22,title,ink,true);
    for(const [i,side] of ['a','b'].entries()){
      await p.add(base('ink',key+'-'+side+'-number'),x,1111+i*192,590,181,{left:206,top:244,width:628,height:193});
      p.stamp([rect(0,0,75,35,navy),text(13,25,20,i?'山側':'海側','#fff')],x+6,1117+i*192,75,35);
    }
  }
  p.put(36,1531,21,'インクの幅　　1102は写真・描画とも25px　　1101は写真20.4〜21.4px相当、描画22px',ink);
  p.put(36,1580,20,'上の測点は編成サイドビューの1001F。写真の撮影年が異なるため、窓の貼り紙は比較に含めない。',muted);
  await p.save('1000-1001',96);
}

async function trace(){
  const p=plate(1272,1767,'1002号の側面　実写の測点とゲーム描画',
    '海側、難波方が左　　実写の左右37〜1,163を外板40〜1,160へ換算　　単位はpx');
  p.put(36,162,25,'01　基準の車体　　両端とも前面1510、側板の車番なし',ink,true);
  await p.add(base('before','1000-1-a'),36,181,1200,342);
  p.put(36,573,25,'02　実写から読んだ位置　　1002号・2024年7月24日',ink,true);
  const obs=refs.find(r=>r.car==='1002'&&r.view==='sea');
  const rows=[rect(0,0,1200,260,'#fff')];
  const column=(u,v,y,h,col)=>rows.push(rect(normal(u),y,normal(v)-normal(u),h,col));
  column(37,1163,53,145,'#e6ebed');
  for(let i=1;i<=7;i++) {
    const a=+obs['w'+i+'L'],b=+obs['w'+i+'R'];
    column(a,b,86,51,'#23697a');
    rows.push(text(normal(between(a,b))-17,74,14,'W'+i,'#286579',true));
  }
  column(+obs.crewL,+obs.crewR,86,51,'#728290');
  for(let i=1;i<=4;i++){
    const x=normal(+obs['d'+i]+.5);
    rows.push(rect(x-1,76,2,135,'#cb6312'),text(x-32,237,17,x.toFixed(1),'#9c450c',true));
  }
  const number=normal(between(+obs.numL,+obs.numR));
  rows.push(rect(number-13.5,175,27,8,'#143367'),text(540,168,17,'車番　'+number.toFixed(1),'#143367',true),
    text(28,32,18,'青緑　客窓の左右端　　　橙　客扉の中心　　　紺　車番の範囲　　　灰　乗務員扉の測点',muted));
  p.stamp(rows,36,589,1200,260);
  p.put(36,901,25,'03　修正後　　短い縦線は実写の位置。窓と扉は別々に再計測',ink,true);
  await p.add(base('mid','six-N-1-a'),36,918,1200,342);
  const marks=[];
  for(let i=1;i<=7;i++){
    const x=normal(between(+obs['w'+i+'L'],+obs['w'+i+'R']));
    marks.push(rect(x-1,137,2,13,'#007589'),rect(x-1,205,2,14,'#007589'));
  }
  for(let i=1;i<=4;i++){
    const x=normal(+obs['d'+i]+.5);
    marks.push(rect(x-1,132,2,12,'#f4882e'),rect(x-1,252,2,11,'#f4882e'));
  }
  p.stamp(marks,36,918,1200,342);
  p.put(36,1309,25,'04　同じ車両の反対側　　山側、難波方が右',ink,true);
  await p.add(base('mid','six-N-1-b'),36,1326,1200,342);
  p.put(36,1719,20,'測点の出典　RailFile.jp　南海1000系モハ1002　　写真そのものは出典ページで確認',muted);
  await p.save('1000-trace',95);
}

async function faces(){
  const p=plate(2144,1940,'正面と斜め　前後の運転台',
    '左から1002・1502・1032・1702　　中央の2面は併結する側。単独の顔を見るため相手を隠して撮影');
  for (const [j,n] of ['1002','1502','1032','1702'].entries()){
    const key=data.cars.find(c=>c.number===n&&c.key.startsWith('same-N')).key;
    const x=22+j*526;
    p.put(x,159,24,n+'　'+(['前照灯','併結側','併結側','尾灯'][j]),ink,true);
    await p.add(base('mid',key+'-front-detail'),x,179,518,480);
    await p.add(base('mid',key+'-cab'),x,667,518,406);
  }
  p.put(22,1128,25,'同じカメラで比較　　基準の難波方先頭と1002号',ink,true);
  for (const [j,file] of [base('before','1000-front-angle'),base('mid','six-N-front-angle')].entries()){
    const x=22+j*1055;
    p.put(x,1177,22,j?'1002F　6両':'基準　6両',muted);
    await p.add(file,x,1195,1044,592);
  }
  p.put(22,1847,22,'両端の車番は前面を薄くなぞる曲面。表示器は風防の三角形に沿わせた。',ink);
  p.put(22,1894,21,'併結時の幌、前面同士の隙間、曲線での追従は連結部の組写真を参照。',muted);
  await p.save('1000-front',94);
}

async function angle(){
  const p=plate(2470,1100,'1000系の両端　同じ望遠の画角',
    '左は1502を写した狭幅車の写真と比較する向き。右は反対向きの1002。どちらも先頭車を手前にした6両');
  for (const [j,tag] of ['six-W-1','six-N-1'].entries()) {
    const x=23+1224*j;
    p.put(x,163,24,j?'難波方　1002　　前寄りにパンタあり':'和歌山市方　1502　　前寄りにパンタなし',ink,true);
    await p.add(base('mid',tag+'-telephoto'),x,180,1200,800);
  }
  p.put(24,1029,23,'前面右側の白い車番、灯具と帯の隙間、屋根肩の丸み、最初の客扉から奥の戸袋までを見る。',ink);
  p.put(24,1070,21,'資料　Transport Network　南海1000系の1002F。比較のための推定画角で、写真の列車種別・行先・併結相手は再現の対象外。',muted);
  await p.save('1000-angle',95);
}

async function reflection(){
  const rows=fs.readFileSync(path.join(root,'reflection.csv'),'utf8').trim().split(/\r?\n/);
  const fields=rows.shift().split(',');
  const samples=rows.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],v])));
  const p=plate(2256,1620,'1002号　前面の白い車番と青帯の見え方',
    '上段は数字に環境反射がない試作。中段は外板と同じ強さで反射する候補。いずれも発光はなし。数字は文字と周囲の青の輝度差（0～255の尺度）。');
  const presets=[['preview','展示用の光源'],['noon','昼・晴れ'],['evening','夕方・晴れ'],['night','夜・雨']];
  const sample=async(i,top,car,time,factor,label)=>{
    const row=samples.find(r=>r.car===car&&r.time===time&&+r.factor===factor);
    if(!row)throw Error([car,time,factor].join('/'));
    const x=24+i*556;
    p.put(x,top-17,24,label+'　　'+(+row.difference>0?'+':'')+(+row.difference).toFixed(1),ink,true);
    await p.add(base('reflection',row.image),x,top,540,405);
  };
  for(const [i,[time,label]] of presets.entries()){
    await sample(i,177,'1002',time,0,label+'　試作');
    await sample(i,640,'1002',time,1,label+'　候補');
  }
  p.put(24,1102,25,'夜・雨　　反射の強さを変えた2案と、別の先頭車での確認',ink,true);
  await sample(0,1160,'1002','night',.5,'1002　外板の半分');
  await sample(1,1160,'1002','night',1.5,'1002　外板の1.5倍');
  await sample(2,1160,'1502','night',1,'1502　候補');
  await sample(3,1160,'1001','night',1,'1001　候補');
  p.put(24,1600,21,'左列は車両タブの光源、反射は全列で走行用。昼・夕・夜はゲームの時刻と天候を使用。背景、雨粒、駅の屋根は含まない。',muted);
  await p.save('1000-reflection',97);
}

async function links(){
  const p=plate(2180,2470,'接続と可動幌　直線と曲線、異形式との併結',
    '車端の防止板は妻間だけに付け、運転台の間は布幌がつながる。角度と撮影側を変えて確認');
  const list=[
    ['six-N-joint2-r0','1802・1302　灰色の妻間幌と防止板'],['same-N-joint7-r0','1032・1702　増結2両の暗い幌と防止板'],
    ['same-N-joint6-r0','1502・1032　向かい合う運転台と渡り板'],['same-W-joint6-r-90','1032・1502　半径90m、下り勾配55‰'],
    ['mix-N-joint6-r90','1502と8300系　半径90m、上り勾配55‰'],['mix-W-joint6-r-230','8300系と1502　半径230m、縦曲線']
  ];
  for (const [i,[tag,desc]] of list.entries()) {
    const x=23+(i%2)*1074,y=117+Math.floor(i/2)*779;
    p.put(x,y+42,24,desc,ink,true);
    await p.add(base('mid',tag),x,y+58,1060,710);
  }
  await p.save('1000-joints');
}

async function motion(){
  const p=plate(2468,1290,'1002号　客扉と夜間の発光',
    '同じカメラで閉、半開、全開。左は日中の中画質、右は夜間の軽量。上帯・腰板・乗務員扉を見比べる');
  for(const [i,open] of [0,.5,1].entries()){
    const caption=['閉','半開','全開'][i];
    for(const [j,key] of [(open?'day-'+open:'1-a'),'night-'+open].entries()){
      const x=23+1222*j,y=118+i*388;
      p.put(x,y+31,23,(j?'夜間　':'日中　')+caption,ink,true);
      await p.add(base(j?'low':'mid','same-N-'+key),x,y+41,1200,342);
    }
  }
  await p.save('1000-motion');
}

async function drafts(){
  const p=plate(2100,1315,'試作からの修正　屋根と表示器を別々に照合',
    '中間画像は制作過程の控え。右の候補と異なるのは、修正の必要だった箇所');
  for(const [j,file] of [base('side-1','six-N-1-a'),base('mid','six-N-1-a')].entries()){
    const x=24+1031*j;
    p.put(x,163,23,j?'屋根と台車の修正後　　外板の上端と集電舟を別に調整':'窓と扉を先に修正　　冷房の下が約15px高い',ink,true);
    await p.add(file,x,182,1020,292);
  }
  for(const [j,file] of [base('side-3','same-N-front'),base('mid','same-N-front')].entries()){
    const x=24+1031*j;
    p.put(x,531,23,j?'表示器を風防の内側へ下げる　　1002の白い数字を字詰め':'屋根だけを下げた試作　　表示器が風防からはみ出す',ink,true);
    await p.add(file,x,553,1020,705,{left:92,top:139,width:476,height:329});
  }
  await p.save('1000-drafts',95);
}

async function glass() {
  const p=plate(1896,1486,'1002　窓上のゴム、銀色の中桟、戸袋に隠れる掲示',
    '海側の第2扉。上段は同じ倍率のゲーム画像。実写はRailFileの1002号を参照。下段は日中と夜の開閉。');
  const area={left:235,top:117,width:456,height:108};
  for(const [j,tag] of ['glass-start','mid'].entries()){
    const x=26+932*j;
    p.put(x,165,25,j?'採用案　中桟を窓ゴムの手前へ':'初回の採寸後　中桟がガラスより暗い',ink,true);
    await p.add(base(tag,'same-N-1-a'),x,184,912,216,area);
  }
  p.put(28,446,23,'個車20面の中桟60本。明るい部分の輝度の中央値は、実写225、初回169、採用案213。撮影条件の差があるため明るさは参考値。',muted);
  const zoom={left:380,top:121,width:174,height:120};
  for(const [j,label] of ['閉　青い掲示と赤い注意票','半開　戸袋の端へ','全開　掲示が隠れる'].entries()){
    const x=26+620*j;
    p.put(x,505,24,label,ink,true);
    const open=[0,.5,1][j];
    await p.add(base('mid','same-N-'+(open?'day-'+open:'1-a')),x,522,604,417,zoom);
    await p.add(base('low','same-N-night-'+open),x,954,604,417,zoom);
  }
  p.put(28,1419,22,'窓から見えるのは向かいの扉と手すり。窓の掲示は写真の色と大きさを簡略化し、広告の文字・図案は使っていない。',ink);
  p.put(28,1458,21,'真ん中は通常画質、下は軽量。照明の違いも見比べる。青の位置は戸当たりから約20px、半開時に見える部分は約34px。',muted);
  await p.save('1000-glass',96);
}

// 試作と採用案の同じ車両・同じ面を比べる。橙色の短い縦線は写真の測点。
async function equipment(){
  const p=plate(1900,1530,'床下の違い　中間電動車の隙間と3つの蓋',
    '上3段は左が修正前、右が採用案。海側は難波方が左、山側は難波方が右。図中の橙色は確認箇所。');
  const rows=fs.readFileSync('docs/fleet/1000/motor-photos.csv','utf8').trim().split(/\r?\n/);
  const header=rows.shift().split(',');
  const marks=Object.fromEntries(rows.find(s=>s.startsWith('1002,')).split(',').map((s,i)=>[header[i],+s]));
  for(const [j,tag] of ['gear-start','mid'].entries()) {
    const x=22+j*939;
    const parts=[
      ['3-a',168,'1302　海側　反対側の箱が見える','1302　電動車のうち中間車では両面を空ける'],
      ['1-b',422,'1002　山側　暗い格子が3つ','1002　張り出した蓋を3つ。短い縦線は実写の中心'],
      ['1-a',420,'1002　海側　同じ幅で分けた機器箱','1002　格子の幅と細い点検扉を実写から取り直す']
    ];
    for(const [i,[suffix,left,old,now]] of parts.entries()){
      const y=174+284*i, top=240, width=366, height=84, zoom=2.5;
      p.put(x,y-15,24,j?now:old,ink,true);
      await p.add(base(tag,'same-N-'+suffix),x,y,width*zoom,height*zoom,{left,top,width,height});
      const overlay=[];
      if(!i)overlay.push('<rect x="389.5" y="57" width="113" height="98" rx="3" fill="none" stroke="#fa9633" stroke-width="4"/>');
      if(i===1)for(const k of [1,3,5]){
        const u=1200-between(marks['edge'+k],marks['edge'+(k+1)]);
        overlay.push(rect(Math.round((u-left)*zoom)-2,152,4,36,orange));
      }
      if(overlay.length)p.stamp(overlay,x,y,width*zoom,height*zoom);
    }
  }
  p.put(24,1014,26,'海側　付随車と制御車の配置を同じ倍率で比較',ink,true);
  const lower=[
    ['2-a','1802　中央より右に隙間'],['4-a','1602　1802よりも大きな右側の箱'],
    ['6-a','1502　妻側の台車から箱までの余白が広い'],['8-a','1702　台車のすぐ横から機器が続く']
  ];
  for(const [i,[suffix,note]] of lower.entries()){
    const x=24+(i%2)*939,y=1096+186*Math.floor(i/2);
    p.put(x,y-18,24,note,ink,true);
    await p.add(base('mid','same-N-'+suffix),x,y,915,115,{left:121,top:213,width:958,height:120});
  }
  p.put(24,1458,22,'車体の長さを1,120pxにそろえ、写真から機器の見える範囲を読んだ。配線や小さな銘板の文字は簡略化した。',muted);
  p.put(24,1496,21,'資料　RailFileの1002F・1031F・1032F、編成サイドビューの1001F。画像はいずれもゲームの描画。',muted);
  await p.save('1000-equipment',96);
}

// 1002の試作と候補。台車は二つの車輪を合わせた外縁、パンタグラフは肘の外縁。
async function roof(){
  const p=plate(1900,1808,'屋根と台車　両端の機器と運転台寄りの位置',
    '1002号の海側。左は調整前、右は候補。橙色の短い線は写真で読んだ両端、青緑はその中央。いずれも外板長1,120pxで比較。');
  const rows=fs.readFileSync('docs/fleet/1000/gear-photos.csv','utf8').trim().split(/\r?\n/);
  const header=rows.shift().split(',');
  const marks=Object.fromEntries(rows.find(s=>s.startsWith('1002,sea,')).split(',').map((s,i)=>[header[i],normal(+s)]));
  const locations=[
    ['elbow1','elbow2',55,7,305,121,3,'難波方　交差する下枠と運転台のアンテナ','難波方　2本の上枠、台座、アンテナ脇の機器'],
    ['elbow3','elbow4',850,7,305,121,3,'妻寄り　後ろに同じパンタグラフ','妻寄り　横長の機器と両端の短い配線'],
    ['rim1','rim2',108,239,228,91,4,'運転台側の台車　中間車と同じ位置','運転台側の台車　車体中央へ約4px移動']
  ];
  for(const [j,tag] of ['truck-start','mid'].entries()){
    const x=24+939*j;
    for (const [i,[a,b,left,top,width,height,zoom,old,now]] of locations.entries()){
      const y=172+419*i, W=width*zoom, H=height*zoom;
      p.put(x,y-16,24,j?now:old,ink,true);
      await p.add(base(tag,'same-N-1-a'),x,y,W,H,{left,top,width,height});
      const cx=between(marks[a],marks[b]);
      const overlay=[rect(Math.round((cx-left)*zoom)-2,H-23,4,23,'#008b81')];
      for(const point of [marks[a],marks[b]]){
        const xx=Math.round((point-left)*zoom)-2;
        overlay.push(rect(xx,0,4,27,orange),rect(xx,H-27,4,27,orange));
      }
      p.stamp(overlay,x,y,W,H);
    }
  }
  const lower=[['3-a','1302　集電装置がある中間車。明るい軸箱の蓋'],['5-a','1102　集電装置がない中間車。暗い軸箱の蓋']];
  for(const [i,[suffix,note]] of lower.entries()){
    const x=24+939*i;
    p.put(x,1409,24,note,ink,true);
    await p.add(base('mid','same-N-'+suffix),x,1426,915,246,{left:72,top:245,width:305,height:82});
  }
  p.put(24,1721,22,'集電舟の上端はゲーム内の架線に合わせて約5.23mを保つ。写真では架線高や撮影角度が異なるため、左右の位置を測った。',muted);
  p.put(24,1762,21,'資料　RailFileの1002・1302・1102号。写真そのものは収録せず、ゲーム画面に測点を重ねた。最下段はどちらも調整後。',muted);
  await p.save('1000-roof',96);
}

async function main(){
  fs.mkdirSync(out,{recursive:true});
  const jobs={sides:comparison,own:()=>roster(),other:()=>roster(true),numbers,trace,faces,angle,links};
  if(ready(path.join(root,'reflection.csv')))jobs.reflection=reflection;
  if(ready(path.join(root,'low','report.json')))jobs.motion=motion;
  jobs.panorama=panorama;
  if(process.env.QA_DRAFT==='1'){
    jobs.drafts=drafts;
    if(ready(path.join(root,'truck-start','same-N-1-a.png')))jobs.roof=roof;
    if(ready(path.join(root,'gear-start','same-N-3-a.png')))jobs.equipment=equipment;
    if(ready(path.join(root,'glass-start','report.json'))&&jobs.motion)jobs.glass=glass;
  }
  if(process.argv[2])return jobs[process.argv[2]]();
  for(const fn of Object.values(jobs))await fn();
}
main().catch(err=>{console.error(err);process.exitCode=1;});
