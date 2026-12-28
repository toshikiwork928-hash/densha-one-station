// Verify wall, opening and window widths in the delivered shell. Reproject the
// actual corners through the game's camera. Compare the x extents with the
// photographed elevation samples in survey.md (not survey-grade photogrammetry).
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {Matrix4,Vector3} from 'three';
import {triangles} from './shell.mjs';

const samples=[
  ['忠岡','ta-refit',[
    ['外壁',[-16.586,111.622,3.503],[-8.679,111.566,3.482]],
    ['窓口横の開口',[-12.274,110.957,.243],[-9.054,111.566,.243]],
  ]],
  ['和泉大宮','io-trace',[
    ['2階外壁',[-19.747,112.637,8.375],[-8.646,112.637,8.375]],
    ['左の4連窓',[-17.9195,112.695,6.903],[-15.0025,112.695,6.903]],
    ['右の2連窓',[-12.7355,112.695,6.903],[-10.8965,112.695,6.903]],
    ['タクシー案内板の両端',[-18.284130,118.098589,2.993],[-15.986550,119.073854,2.993]],
  ]],
  ['孝子','ky-trace',[
    ['外壁',[-13.228,-67.47,4.922],[-13.201,-59.076,4.914]],
    ['開口上のまぐさ',[-13.447,-67.223,4.124],[-13.447,-63.693,4.124]],
    ['庇の先端',[-13.996,-68.404,5.232],[-13.996,-58.003,5.232]],
  ]],
];
const folder=process.argv[2];
const views=folder?JSON.parse(readFileSync(join(folder,'final','views.json'))):null;
const records=[],frames=[],colors=['#83efde','#ffce78','#f99df3','#add7ff'];
const rounded=x=>+x.toFixed(3);
for(const [station,key,lines] of samples){
  const targets=lines.flatMap(([,a,b])=>[a,b]).map(t=>({target:t,delta:Infinity}));
  triangles(station,tri=>{
    for(const [x,q,h] of tri)for(const item of targets){
      const [a,b,c]=item.target;
      if(Math.abs(x-a)>.01||Math.abs(q-b)>.01||Math.abs(h-c)>.01)continue;
      const d=Math.hypot(x-a,q-b,h-c);
      if(d<item.delta){item.delta=d;item.real=[x,q,h];}
    }
  });
  for(const t of targets)assert(t.delta<.0005,station+' missing corner '+t.target+' '+t.delta);
  if(!views){console.log(station,targets.length,'mesh corners');continue;}
  const v=views[key];
  assert.equal(v.station,station);
  const [width,height]=v.pixels;
  const project=new Matrix4().fromArray(v.projection).multiply(new Matrix4().fromArray(v.viewMatrix))
    .multiply(new Matrix4().fromArray(v.modelMatrix));
  function xy([x,q,h]){
    const ndc=new Vector3(x,h,q).applyMatrix4(project);
    assert(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))<=1,key+' outside view');
    return [rounded((ndc.x+1)*width/2),rounded((1-ndc.y)*height/2)];
  }
  let wallWidth,wallPixels,marks='',cells='';
  for(const [i,[label]] of lines.entries()){
    const [a,b]=targets.slice(i*2,i*2+2).map(t=>t.real);
    const [u,v]=[xy(a),xy(b)];
    // The taxi panel runs diagonally. Its length is measured along the rail.
    const meters=label==='タクシー案内板の両端'?Math.hypot(b[0]-a[0],b[1]-a[1]):
      b[station==='孝子'?1:0]-a[station==='孝子'?1:0];
    const pixels=v[0]-u[0];
    assert(meters>0&&pixels>0);
    if(!i){wallWidth=meters;wallPixels=pixels;}
    const m=rounded(100*meters/wallWidth),p=rounded(100*pixels/wallPixels);
    records.push({station,key,label,meters:rounded(meters),wallPercent:m,screenPx:[u,v],screenPercent:p});
    const color=colors[i],shift=[-12,18,-12,16][i];
    const d='M'+u[0]+' '+(u[1]+shift)+' L'+v[0]+' '+(v[1]+shift);
    marks+='<g stroke-linecap="round"><path d="'+d+'" stroke="#182431" stroke-width="5"/><path d="'+d+'" stroke="'+color+'" stroke-width="2.5"/>';
    for(const [x,y] of [u,v])marks+='<path d="M'+x+' '+y+'v'+shift+'" stroke="'+color+'" stroke-width="3"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="'+color+'" stroke="#162936" stroke-width="1.5"/>';
    marks+='</g>';
    cells+='<tr><td><i style="background:'+color+'"></i>'+label+'</td><td>'+meters.toFixed(3)+' m</td><td>'+m.toFixed(1)+'%</td><td>'+pixels.toFixed(1)+' px</td><td>'+p.toFixed(1)+'%</td></tr>';
  }
  const data=readFileSync(join(folder,'final',key+'.webp')).toString('base64');
  frames.push('<section><h2>'+station+'　<small>'+key+'</small></h2><svg viewBox="0 0 '+width+' '+height+'"><image width="'+width+'" height="'+height+'" href="data:image/webp;base64,'+data+'"/>'+marks+'</svg>'+
    '<table><tr><th>測った幅</th><th>躯体</th><th>壁に対する比</th><th>画面</th><th>壁に対する比</th></tr>'+cells+'</table></section>');
}
if(folder){
  const dir=join(folder,'elevations');
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'measurements.json'),JSON.stringify(records,null,2)+'\n');
  writeFileSync(join(dir,'frames.html'),`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>3駅の正面と開口</title><style>html{color:#173247;font-family:sans-serif}body{max-width:1000px;margin:2em auto;padding:0 1em}
section{break-inside:avoid;margin:3em auto}small{color:#557484;font-size:.74em}table{border-collapse:collapse;width:100%}th,td{text-align:right;padding:.6em;border-bottom:1px solid #c6d3db}
td:first-child,th:first-child{text-align:left}i{display:inline-block;margin-right:.5em;width:.8em;height:.8em;border:1px solid #466171}svg{width:100%}p{line-height:1.72}</style>
<h1>3駅の正面と開口</h1><p>ゲーム画面に、配信モデルの頂点を同じカメラで投影した。丸印が角の位置。補助線は上下に少し離している。
画面上では奥行きや視点の高さに応じて横幅の比率が変わる。隠れた頂点も含む。現地写真の参照先と推定の範囲は survey.md に記載した。</p>
${frames.join('\n')}</html>\n`);
  console.log(JSON.stringify(records));
}
