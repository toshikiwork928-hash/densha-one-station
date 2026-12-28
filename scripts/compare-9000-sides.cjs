// 同一環境の qa-9000-sides.cjs の出力を照合。sharp は撮影用のツールディレクトリで解決する。
// node scripts/compare-9000-sides.cjs 変更前のディレクトリ 変更後のディレクトリ 出力先
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sharp = require(require.resolve('sharp',{paths:[path.resolve(process.env.QA_TOOLS || '.')]}));
const [before,after,out] = process.argv.slice(2);
const survey = folder => JSON.parse(fs.readFileSync(path.join(folder,'survey.json'),'utf8'));
const image = (folder,key) => fs.readFileSync(path.join(folder,key+'.png'));
const camera = ({name,w,h,eye,at,ppm}) => [name,w,h,eye,at,ppm];

// 乗務員扉直後の客室窓。前後の余白を別々に検査する。画角は1200×342、上帯はy=119。
// trace-9000-photos.py と同じ明度差。実写の方向に合わせたPNGを使い、座標定数を参照しない。
function firstWindow(pixel,name) {
  const lum=(x,y)=>pixel(x,y,(r,g,b)=>.299*r+.587*g+.114*b);
  function peak(left,right,top,bottom,sample) {
    let best=-Infinity,worst=Infinity,position=left;
    for(let x=left;x<right;x++) {
      let score=0;
      for(let y=top;y<bottom;y++)score+=sample(x,y);
      worst=Math.min(worst,score);
      if(score>best){best=score;position=x;}
    }
    // 無窓の平らな面でも探索範囲の端を「境界」として拾う事故を避ける。
    assert((best-worst)/(bottom-top)>15,name+' 境界なし x='+left);
    return position;
  }
  const edge=(x,y)=>lum(x+1,y)-lum(x-1,y);
  const rim=(x,y)=>Math.abs(edge(x,y));
  const crew=peak(93,99,155,184,edge);
  const left=peak(120,128,146,204,rim),right=peak(169,176,146,204,rim);
  const door=peak(209,219,153,234,(x,y)=>-lum(x,y));
  const a=left-crew,b=door-right;
  // 9501・9502・9509・9510・9511・9512の両側面12枚における範囲。
  assert(a>=26 && a<=29 && b>=38 && b<=43,name+' 乗務員扉側 '+a+' 客扉側 '+b);
  return [a,b];
}

// 正投影のPNG上で標示と帯を検査。クハは運転台を左、他は難波方を左にそろえる。
// 青い標示は和歌山市寄り、赤い掲示は4両編成の和歌山市方先頭車だけにある。
async function markings(file,number,hill,name,counts) {
  const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(info.width,1200); assert.equal(info.height,342);
  const head=number.startsWith('95'), rear=head&&Number(number)%2===0;
  const flip=hill!==rear;
  const pixel=(x,y,test)=>{
    const i=(y*1200+(flip?1199-x:x))*3;
    return test(data[i],data[i+1],data[i+2]);
  };
  const blue=(r,g,b)=>b-r>22&&b-g>8&&r<130;
  const pink=(r,g,b)=>r-g>20&&b-g>7;
  const silver=(r,g,b)=>Math.min(r,g,b)>90&&Math.max(r,g,b)-Math.min(r,g,b)<30;
  const orange=(r,g,b)=>r-g>26&&g-b>54;
  function runs(y,test){
    const out=[];
    for(let x=40; x<1160; x++){
      if(!pixel(x,y,test))continue;
      const first=x;
      while(x<1160&&pixel(x,y,test))x++;
      if(x-first>=8)out.push((first+x)/2);
    }
    return out;
  }
  function check(actual,expected) {
    const label=name+' '+number+' '+JSON.stringify(actual);
    assert.equal(actual.length,expected.length,label);
    actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<=2,label));
  }
  const stickers=rear?[148,352]:head?[922,1126]:[861.5,1066.5,1120.5];
  const notices=['9502','9510'].includes(number)?[202.5,297.5,460.5,555.5,718.5,813.5,1071.5]:[];
  // y=164は乗務員扉の銀縁より後ろの斜め帯だけが8px以上続く。
  check(runs(164,blue),head?[111,...stickers]:stickers);
  check(runs(155,pink),notices);
  const sideX=head?450:335; // 腰帯が客戸で切れるため、戸袋より奥で測る。
  const sections=[[sideX,129,132,136],[sideX,229,231,233]];
  if(head)sections.push([60,225,229,233]);
  for(const [x,y1,y2,y3] of sections){
    assert(pixel(x,y1,blue)&&pixel(x,y2,silver)&&pixel(x,y3,orange),name+' 帯の境界 '+x+' '+y2);
  }
  // 斜め帯は客室窓に隠れる部分を除いて3か所。水平部は縦、斜め部は横に走査する。
  // 写真12面で青上端から26、72、100px下の青終端は中央値129、99、84、
  // 橙始端は133、105、88。サッシやアンチエイリアスに掛からない中寄りを拾う。
  const folds=head?[[145,127,131,136],[191,100,103,108],[219,82,86,91]]:[];
  for(const [y,x1,x2,x3] of folds){
    assert(pixel(x1,y,blue)&&pixel(x2,y,silver)&&pixel(x3,y,orange),name+' 斜め帯 '+y);
  }
  counts.views++;counts.blue+=stickers.length;counts.pink+=notices.length;counts.bandSections+=sections.length;
  counts.folds+=folds.length;
  if(head)return firstWindow(pixel,name);
}

async function changed(a,b,left,width) {
  const read = file => sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const [x,y] = await Promise.all([read(a),read(b)]);
  const pixels = x.info.width*x.info.height;
  assert.deepEqual(x.info,y.info);
  assert.equal(x.info.channels,3);
  let total=0,inside=0;
  const bounds={x0:x.info.width,y0:x.info.height,x1:-1,y1:-1};
  for(let i=0;i<pixels;i++){
    const k=3*i;
    if (x.data[k]===y.data[k] && x.data[k+1]===y.data[k+1] && x.data[k+2]===y.data[k+2]) continue;
    total++;
    const col=i%x.info.width,row=Math.floor(i/x.info.width);
    if (col>=left && col<left+width) {
      inside++;
      bounds.x0=Math.min(bounds.x0,col); bounds.x1=Math.max(bounds.x1,col);
      bounds.y0=Math.min(bounds.y0,row); bounds.y1=Math.max(bounds.y1,row);
    }
  }
  return {pixels,total,left,width,regionPixels:width*x.info.height,inside,bounds:inside?bounds:null};
}

async function main() {
  const a=survey(before), b=survey(after);
  for(const s of [a,b]) {
    assert.deepEqual(s.errors,[]);
    assert.equal(s.frames.length,202);
    assert.equal(s.cars.length,64);
  }
  assert.equal(a.browser,b.browser);
  assert.equal(a.driver,b.driver);
  assert.deepEqual(a.frames.map(camera),b.frames.map(camera),'カメラまたは画角が異なる');
  const result={browser:b.browser,driver:b.driver,cameraPairs:b.frames.length,identicalPNG:0,
    independent8300:0,partnerCarSides:0,partnerInteriorDiff:0,faces:{},windows:{}};
  const partners=new Set(), primary=new Map(), gaps=[];
  result.markings={views:0,blue:0,pink:0,bandSections:0,folds:0};
  for (const c of b.cars) {
    if(c.id.startsWith('control-'))continue;
    for(const side of ['sea','hill']) {
      const name=[c.id,c.car,side].join('-');
      if(c.kind==='commuter-9000')primary.set(name,c.number);
      else partners.add(name);
    }
  }
  const frames = ['name,width,height,eye_x,eye_y,eye_z,at_x,at_y,at_z,px_per_m,calls_before,calls_after,tris_before,tris_after,same_png'];
  for (const [i,f] of b.frames.entries()) {
    const av=a.frames[i], x=image(before,f.name), y=image(after,f.name);
    const same=x.equals(y);
    if (same) result.identicalPNG++;
    if(primary.has(f.name)){
      const gap=await markings(y,primary.get(f.name),f.name.endsWith('-hill'),f.name,result.markings);
      if(gap)gaps.push(gap);
    }
    if (f.name.startsWith('control-')) {
      assert(same,f.name+' 8300系に差分');
      result.independent8300++;
    }
    if (partners.has(f.name)) {
      // 写真の端には隣の9000系が写るため、車体の内側を比較する。
      const delta=await changed(x,y,42,1116);
      assert.equal(delta.inside,0,f.name);
      result.partnerCarSides++;
      result.partnerInteriorDiff+=delta.inside;
    }
    if (['9501-front','9502-front','six-N-front','six-W-front'].includes(f.name)) {
      const delta=await changed(x,y,114,432);
      if (f.name.startsWith('six-')) {
        // 6両の正面中央では、元の9501/9502が9511/9512に変わる車番以外を維持。
        const b=delta.bounds;
        assert(b && b.x0>=432 && b.x1<=506 && b.y0>=195 && b.y1<=232,f.name+' 車番以外に差分');
      } else assert.equal(delta.inside,0,f.name);
      result.faces[f.name]=delta;
    }
    frames.push([f.name,f.w,f.h,...f.eye,...f.at,f.ppm??'',av.calls,f.calls,av.triangles,f.triangles,+same].join(','));
  }
  assert.equal(result.independent8300,24);
  assert.equal(result.partnerCarSides,32);
  assert.deepEqual(result.markings,{views:88,blue:224,pink:112,bandSections:216,folds:120});
  assert.equal(gaps.length,40);
  const range=i=>[Math.min(...gaps.map(g=>g[i])),Math.max(...gaps.map(g=>g[i]))];
  result.firstWindowSpacing={views:gaps.length,fromCrewGlass:range(0),toPassengerDoor:range(1)};
  assert.equal(Object.keys(result.faces).length,4);
  for(const [label,id] of [['cab',1],['intermediate',2]]) {
    const scan = s => {
      const c=s.cars.find(c=>c.id==='six-N' && c.car===id);
      const round=x=>Math.round(x*100)/100;
      return {
        litIntervals:c.light.length,
        windowCenters:c.light.filter(([l,r])=>r-l>30).map(([l,r])=>round((l+r)/2+40)),
        doorCenters:c.open.map(d=>round(40+1120*d.u)),
        displayCenter:round(40+1120*(c.display[0][2]/19.5+.5)),
      };
    };
    result.windows[label]={before:scan(a),after:scan(b)};
  }
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'frames.csv'),frames.join('\n')+'\n');
  fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
