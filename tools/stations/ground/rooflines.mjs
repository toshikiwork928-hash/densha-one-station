// Compare the platform roofs in the delivered shell against aerial readings.
// All coordinates and the source of each measured span are in survey.md.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {triangles} from './shell.mjs';

const plans=JSON.parse(readFileSync('src/world/field/ground-stations.json'));
const northFirst=[
  // Station, shell mesh, track, platform length, then image coordinates of
  // platform and roof ends (both pairs in Namba to Wakayama order).
  ['忠岡','TadaokaRails',1,220,[1400,185,742,185]],
  ['忠岡','TadaokaRails',2,220,[1490,190,1008,190]],
  ['和泉大宮','OmiyaWood',1,220,[1336,130,553,130]],
  ['和泉大宮','OmiyaWood',2,220,[1280,200,893,253]],
  ['孝子','KyoshiShelter',1,145,[205,1245,268,334]],
  ['孝子','KyoshiEave',2,145,null],
];
const decimal=x=>Number(x.toFixed(3));
function inspect([station,name,track,length,photo],lite) {
  const side=track===1?1:-1, edges=[],posts=[];
  triangles(station,(points,part)=>{
    if(part!=='Shell_'+name)return;
    const [x,q,h]=[0,1,2].map(j=>points.map(p=>p[j]));
    if(!x.every(l=>l*side>0))return;
    const min=Math.min(...q),max=Math.max(...q);
    // Broad, upper-facing panels only. Exclude ridge, gutter and trim.
    const up=(q[1]-q[0])*(x[2]-x[0])-(x[1]-x[0])*(q[2]-q[0]);
    if(up>0 && Math.min(...h)>3.89 && max-min>3.1 && Math.max(...x)-Math.min(...x)>.42)
      edges.push([min,max]);
    // A section through the row of uprights, clear of plinths and braces.
    if(x.every(l=>l*side>5.69&&l*side<6.55) && Math.min(...h)<3.195 && Math.max(...h)>3.195)
      posts.push(...q);
  },lite);
  const [a,b]=edges[0];
  assert(edges.length>=4&&edges.every(([s,e])=>s===a&&e===b));
  assert(a>=-length/2&&b<=length/2);
  if(name!=='KyoshiShelter'){
    const band=plans[station].strips.find(row=>row[2]===side);
    assert(Math.abs(a-band[3])<.0005&&Math.abs(b-band[4])<.0005);
  }
  const pairs=[];
  for(const v of posts.sort((l,r)=>l-r)){
    if(!pairs.length||v-pairs.at(-1)[1]>.44)pairs.push([v,v]);
    else pairs.at(-1)[1]=v;
  }
  const covered=pairs.map(([l,r])=>(l+r)/2);
  const obstacles=plans[station].obstacles.filter(([k,x])=>
    ['bent','hut-post','hut-end'].includes(k)&&side*x>0).map(([, ,q])=>q).sort((l,r)=>l-r);
  assert(covered.length===obstacles.length&&covered.length>0);
  assert(covered.every((q,i)=>q>a&&q<b&&Math.abs(q-obstacles[i])<.0005));
  const fraction=photo?.slice(2).map(x=>(x-photo[0])/(photo[1]-photo[0]));
  if(fraction)assert(0<=fraction[0]&&fraction[0]<fraction[1]&&fraction[1]<=1);
  return {station,track,length,ends:[a,b].map(decimal),metres:decimal(b-a),
    columns:covered.map(decimal),photo,estimate:fraction?.map(x=>decimal(x*100))??null};
}

const rows=northFirst.map(spec=>{
  const entry=inspect(spec,true);
  assert.deepEqual(entry,inspect(spec,false));
  return entry;
});
console.log(JSON.stringify(rows));

function drawing() {
  const ink='#193a4b',muted='#466472',green='#0a736c',gold='#ad6215',base='#e4ecec';
  const left=286,width=766,right=left+width;
  const lines=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1480 876" width="1480" height="876" role="img" aria-labelledby="title desc">',
    '<title id="title">上屋と柱の位置</title><desc id="desc">1番と2番の上屋をホームの両端に合わせ、航空写真で読んだ範囲とモデルで確認した位置を示す。孝子1番は待合所。2番の写真上の範囲は未確定。</desc>',
    '<rect width="1480" height="876" fill="#fff"/>',
    '<g font-family="Noto Sans CJK JP, Yu Gothic, sans-serif">'];
  const rect=(x,y,w,h,fill)=>lines.push(`<rect x="${decimal(x)}" y="${y}" width="${decimal(w)}" height="${h}" fill="${fill}"/>`);
  function text(x,y,label,size=22,color=ink,anchor='start',weight=500){
    lines.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${label}</text>`);
  }
  text(36,55,'上屋と柱の位置',36,ink,'start',700);
  text(36,94,'各ホームの両端をそろえて表示。忠岡・和泉大宮は全長220 m、孝子は145 m。',22,muted);
  rect(956,33,57,9,gold);text(1027,46,'航空写真の概算',21);
  rect(1211,26,56,22,green);
  lines.push('<circle cx="1239" cy="37" r="4" fill="#fff"/>');
  text(1281,46,'モデルと柱列',21);
  text(left,148,'← なんば方');text(right,148,'和歌山市方 →',22,ink,'end');
  text(left+width/2,148,'ホーム中央',19,muted,'middle');
  text(1184,148,'被覆率',20,muted,'end');text(1356,148,'モデル長',20,muted,'end');
  text(1440,148,'柱列',20,muted,'end');
  rows.forEach(({station,track,length,ends,columns,metres,estimate},i)=>{
    const y=170+i*99;
    if(Math.floor(i/2)!==1)rect(24,y,1432,99,'#f4f7f6');
    if(track===1)text(44,y+59,station,29,ink,'start',700);
    text(234,y+57,track+'番',24,ink,'end',600);
    for(const [dy,h] of [[19,10],[43,24]])rect(left,y+dy,width,h,base);
    for(let j=1;j<4;j++)rect(left+width*j/4,y+12,1,62,j===2?'#899fa5':'#ccdada');
    if(estimate)rect(left+width*estimate[0]/100,y+19,width*(estimate[1]-estimate[0])/100,10,gold);
    const px=q=>left+(.5+q/length)*width;
    rect(px(ends[0]),y+43,px(ends[1])-px(ends[0]),24,green);
    for(const q of columns)lines.push(`<circle cx="${decimal(px(q))}" cy="${y+55}" r="4" fill="#fff"/>`);
    text(1184,y+32,estimate?'約'+Math.round(estimate[1]-estimate[0])+'%':'未確定',21,gold,'end');
    text(1184,y+65,(metres/length*100).toFixed(1)+'%',25,green,'end',700);
    text(1356,y+55,metres.toFixed(3)+' m',23,ink,'end');text(1440,y+55,columns.length,24,ink,'end');
  });
  text(36,806,'白点は同じ位置に立つ支柱を1組としたもの。孝子1番は待合所の屋根面と端の柱を含む。',21,muted);
  text(36,844,'地理院タイル「年度別空中写真（2021年度）」を参照。写真の端の読取りには影や列車による不確かさがある。',21,muted);
  return [...lines,'</g></svg>',''].join('\n');
}
if(process.argv[2]){
  mkdirSync(process.argv[2],{recursive:true});
  writeFileSync(join(process.argv[2],'rooflines.svg'),drawing());
}
