// A plan of the tested paths, not a copy of a station diagram. Shell walls are
// sectioned from the distributed lite geometry. Both levels share these vertices.
// Requires Node 24. Run from the project root and pass an output directory.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {triangles} from './shell.mjs';
import {accessProbes} from './access.ts';
const destination=process.argv[2];
if(!destination)throw Error('Pass a directory for SVG plans');
mkdirSync(destination,{recursive:true});
const navy='#1b374b', muted='#526a76', walk='#007873', crossing='#803875', stair='#c35413';
const stations={
  忠岡:{file:'tadaoka',range:[66,139,23,-21],names:[
    [11.79,82,17,83,'斜路'],[9.64,93.36,15.3,95,'7段'],[12.774,108.333,17.7,105,'東改札'],
    [19.835,113.67,21,120,'駅前道路へ'],[-11.79,82,-15.7,81,'斜路'],[-9.64,93.36,-15.3,90,'7段'],
    [-13.1,97.948,-18.6,97,'トイレ前'],[-9.82,102.45,-6.51,99,'特産品展示'],
    [-10.592,109.994,-17.8,108,'西改札'],[-14.031,110.57,-18.73,114.78,'券売機'],[-9.93,112.28,-15.2,118,'外の段・斜路'],
  ]},
  和泉大宮:{file:'izumiomiya',range:[72,134,19,-24.5],names:[
    [10.65,92,15.18,91,'内側の斜路'],[11.106,108.158,17.4,106,'東改札'],
    [12.19,122.55,16,123.5,'駅前道路へ'],[-10.316,86.83,-15.3,85,'斜路・踊り場'],
    [-9.12,97.45,-6.43,94.3,'3段'],[-17.09,102.43,-21.92,98,'トイレ前'],
    [-15.37,108.45,-21.76,108,'西改札'],[-15.45,114.6,-12.7,118.4,'外2段'],
    [-17.986,118.196,-22,119.6,'タクシーのりば'],[-10.55,119,-8.14,124.78,'外の斜路'],
  ]},
  孝子:{file:'kyoshi',range:[-96.5,-43.5,14.4,-26.1],names:[
    [7.379,-73.75,11.55,-74.1,'8段'],[7.2,-63.66,11.51,-62.16,'木造待合所'],
    [-7.379,-73.75,-3.08,-71.56,'8段'],[-10.85,-75.26,-13.65,-81.87,'トイレ前'],
    [-11.099,-65.47,-13.33,-59.9,'改札'],[-14.15,-65.42,-21.7,-66.17,'外5段'],
    [0,-78.506,2.44,-85.71,'構内踏切'],[-18.96,-53.38,-23.02,-51.53,'横断歩道'],
    [-18.96,-77.044,-22.91,-78.39,'横断歩道'],
  ]},
};
function draw(name,{file,range:[lo,hi,top,bottom],names}){
  const width=1400, factor=(width-84)/(hi-lo), edge=106, plot=(top-bottom)*factor;
  const round=t=>+t.toFixed(1), pos=(x,z)=>[round(42+factor*(z-lo)),round(edge+factor*(top-x))];
  const height=Math.ceil(plot+edge+84),out=[];
  const path=(points)=>'M'+points.map(p=>pos(...p).join(' ')).join('L');
  const label=(u,v,text,size=20,color=navy,anchor='middle',halo=false)=>
    out.push(`<text x="${u}" y="${v}" fill="${color}" font-size="${size}" text-anchor="${anchor}"`+
      (halo?' paint-order="stroke" stroke="#f9faf6" stroke-width="7" stroke-linejoin="round"':'')+'>'+text+'</text>');
  const line=(id,color,w,attrs='')=>{if(id)out.push(`<path d="${id}" fill="none" stroke="${color}" stroke-width="${w}" ${attrs}/>`);};
  const rect=(x0,x1,z0,z1,fill)=>out.push(`<path d="${path([[x0,z0],[x0,z1],[x1,z1],[x1,z0]])}Z" fill="${fill}"/>`);
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">`,
    `<title>${name}　駅前からホームまでの歩行検査</title>`,
    '<rect width="100%" height="100%" fill="#fff"/>',
    '<g font-family="Noto Sans CJK JP, Yu Gothic, sans-serif" font-weight="600">');
  label(41,50,name+'　改札とホームの歩行経路',32,navy,'start');
  label(1358,48,'ゲーム内の配置　／　入口周辺を拡大',19,muted,'end');
  label(42,90,'←　なんば方',20,navy,'start');
  label(1358,90,'和歌山市方　→',20,navy,'end');
  out.push(`<clipPath id="extent"><rect x="42" y="${edge}" width="${width-84}" height="${round(plot)}"/></clipPath>`,
    '<g clip-path="url(#extent)">');
  rect(bottom,top,lo,hi,'#f1f4f2');
  for(let q=Math.ceil(lo/5)*5;q<hi;q+=5)
    line(path([[bottom,q],[top,q]]),'#dde4e1',1);
  const half=name==='孝子'?72.5:110;
  for(const s of [-1,1]){
    rect(s*3.54,s*8.6,-half,half,'#d7e0e1');
    rect(s*4.081,s*4.393,-half,half,'#ebcd7d');
    for(let q=lo;q<hi;q+=.67)
      line(path([[s*2-1.079,q],[s*2+1.079,q]]),'#b4bdbc',3);
    for(const x of [s*2-.533,s*2+.533])line(path([[x,lo],[x,hi]]),'#728389',1.8);
  }
  if(name==='孝子')rect(-14,14,-80,-77,'#becac8');
  let floors='',walls='';
  triangles(name,t=>{
    const zs=t.map(a=>a[1]);
    if(Math.max(...zs)<lo||Math.min(...zs)>hi)return;
    const [a,b,c]=t;
    const area=(b[1]-a[1])*(c[0]-a[0])-(c[1]-a[1])*(b[0]-a[0]);
    if(area>.08 && Math.max(a[2],b[2],c[2])<1.552)floors+=path(t)+'Z';
    // Cut the shell at torso height. Use a lower plane on the low side of
    // the grade change to expose the gates and the crossing enclosure.
    const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3;
    const cut=name==='孝子' ? (z<-72.5||x< -14?.811:2.256)
      : Math.abs(x)>8.61&&z>93 ? (name==='忠岡'?.973:1.554) : 2.205;
    const pts=[];
    for(const [p,r] of [[a,b],[b,c],[c,a]]){
      if((p[2]<cut)===(r[2]<cut))continue;
      const f=(cut-p[2])/(r[2]-p[2]);
      pts.push([p[0]+f*(r[0]-p[0]),p[1]+f*(r[1]-p[1])]);
    }
    if(pts.length===2&&Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])>.017)walls+=path(pts);
  });
  out.push(`<path fill="#e6dcc8" stroke="#e6dcc8" stroke-width="1.4" d="${floors}"/>`);
  line(walls,'#516777',2.6,'stroke-linecap="round"');
  const routes=[];
  accessProbes(name,(id,points,n)=>{
    const color=n?stair:id.includes('crossing')?crossing:walk;
    if(points.every(p=>p[1]<lo||p[1]>hi))return;
    routes.push([path(points),color]);
    if(n){
      const [[x,z],[u,v]]=points,dt=x===u?[.61,0]:[0,.61];
      for(let j=0;j<=n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
        line(path([[a-dt[0],b-dt[1]],[a+dt[0],b+dt[1]]]),'#9e8159',2);
      }
    }
  });
  for(const [d] of routes)line(d,'#fff',8.4,'stroke-linejoin="round" stroke-linecap="round"');
  for(const [d,c] of routes)line(d,c,5.1,'stroke-linejoin="round" stroke-linecap="round"');
  for(const side of [1,-1]){
    const [u,v]=pos(side*6,name==='孝子'?-50.7:lo+3.2);
    label(u,v+8,side>0?'1番':'2番',22,navy,'middle',true);
  }
  for(const [x,z,l,q,title] of names){
    const [u,v]=pos(x,z),[a,b]=pos(l,q);
    line(path([[x,z],[l,q]]),muted,1.7);
    out.push(`<circle cx="${u}" cy="${v}" r="4.5" fill="#fff" stroke="${navy}" stroke-width="2"/>`);
    label(a,b+7,title,20,navy,'middle',true);
  }
  out.push('</g>');
  const y=height-37;
  for(const [u,c,caption] of [[43,walk,'通路・斜路'],[240,stair,'階段'],...(name==='孝子'?[[384,crossing,'構内踏切']]:[])]){
    line(`M${u} ${y}h43`,c,5.4);
    label(u+57,y+7,caption,19,navy,'start');
  }
  label(705,y+7,'検査した経路を表示。周辺の道路や設備は一部省略。',17,muted,'start');
  line(`M${round(1357-5*factor)} ${y-9}v9h${round(5*factor)}v-9`,navy,2.7);
  label(round(1357-2.5*factor),y-10,'5 m',16);
  out.push('</g></svg>');
  writeFileSync(join(destination,file+'-walk.svg'),out.join('\n')+'\n');
}
for(const [name,cfg] of Object.entries(stations))draw(name,cfg);
