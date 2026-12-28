// Inspect the whole swath of each ramp and landing, including areas BETWEEN
// the walking samples in access.ts. Use the unmodified triangles in each GLB.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {triangles} from './shell.mjs';

// Station, area, axis (0=X or 1=Q), transverse centre, inspected half-width,
// then station coordinates and elevations. A third value is the height just
// beyond a small lip where an exterior slab sits on top of the forecourt.
const paths=[
  ...[1,-1].map((s,i)=>['忠岡',i?'2番 改札内':'1番 改札内',1,s*11.79,.462,
    [[73.419,1.51],[75.12,1.51],[83.955,.8765],[85.715,.8765],[94.55,.243],[96.16,.243]]]),
  ['忠岡','1番 駅前',0,108.416,.236,[[15.8,.243],[16.167,.243],[18.742,.084,.083],[19.835,.083]]],
  ['忠岡','2番 駅前',1,-9.932,.236,[[111.382,.243],[111.65,.243],[114.698,.063,.062],[115.273,.062]]],
  ['和泉大宮','1番 改札内',1,10.675,.466,[[85.601,1.51],[87.13,1.51],[99.13,.81],[106.689,.81]]],
  ['和泉大宮','2番 改札内',1,-10.3085,.4435,
    [[79.038,1.51],[81.11,1.51],[85.884,1.26],[87.72,1.26],[92.494,1.01],[94.141,1.01]]],
  ['和泉大宮','1番 駅前',1,12.189,.236,
    [[109.713,.81],[112.459,.81],[117.551,.51],[125.773,.085,.083],[131.114,.083]]],
  ['和泉大宮','2番 駅前',1,-10.548,.236,
    [[113.394,1.01],[114.16,1.01],[119.09,.711,.71],[119.247,.71],[125.822,.085]]],
  ['孝子','外段前の歩道',1,-15.88,.236,
    [[-77.044,.066],[-76.458,.066],[-67.615,.659],[-63.072,.659],[-54.018,.066],[-53.379,.066]]],
];
const round=v=>Number(v.toFixed(6));
const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x);
const area=p=>p.slice(2).reduce((s,b,i)=>s+Math.abs(cross(p[0],p[i+1],b))/2,0);

// Remove one triangle from a convex uncovered area. Partition the outside
// into disjoint convex fragments. Counting overlapping triangles twice would
// otherwise allow a gap of equal area to pass.
function remove(uncovered,tri) {
  const out=[];
  for(let poly of uncovered){
    for(let i=0;i<3 && poly.length>=3;i++){
      const a=tri[i],b=tri[(i+1)%3],keep=[],rest=[];
      let p=poly.at(-1),v=cross(a,b,p);
      for(const q of poly){
        const w=cross(a,b,q);
        if(w*v<0){
          const f=v/(v-w);
          const cut=[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])];
          keep.push(cut);rest.push(cut);
        }
        if(w>=0)keep.push(q);
        if(w<=0)rest.push(q);
        p=q;v=w;
      }
      if(area(rest)>1e-14)out.push(rest);
      poly=keep;
    }
  }
  return out;
}
// A duplicated half-panel must leave a triangular hole, even if the sum of
// the areas equals the area under test. A complementary face closes it.
const test=[[0,0],[1,0],[1,1],[0,1]],half=test.slice(0,3);
const hole=remove(remove([test],half),half);
assert.equal(hole.reduce((s,p)=>s+area(p),0),.5);
assert.equal(remove(hole,[test[0],test[2],test[3]]).length,0);
// Preserve a 1 mm transverse gap between two complete slabs.
const split=[[0,.4995],[.5005,1]].reduce((rest,[a,b])=>{
  const corners=[[a,0],[b,0],[b,1],[a,1]];
  return remove(remove(rest,corners.slice(0,3)),[corners[0],corners[2],corners[3]]);
},[test]);
assert.equal(round(split.reduce((s,p)=>s+area(p),0)),.001);

function inspect(station,lite){
  const pieces=[];
  triangles(station,([a,b,c],part)=>{
    // X,Q,H is a left-handed triple. Keep only upward structural faces,
    // excluding undersides, vertical walls, decals and separate detail meshes.
    if(part.startsWith('Shell_') && cross(a,b,c)<-1e-10 && Math.max(a[2],b[2],c[2])<1.511)
      pieces.push([a,b,c]);
  },lite);
  return paths.filter(p=>p[0]===station).map(([,name,axis,centre,r,points])=>{
    const x=centre-r,y=centre+r,profile=[];
    let total=0,missing=0,maxDelta=0;
    for(let j=1;j<points.length;j++){
      const [a,h,h0=h]=points[j-1],[b,h1]=points[j];
      // Match exported Float32 endpoint precision. Never snap an internal
      // floor vertex or fill a hole using a tolerance on the horizontal plane.
      const u=Math.fround(a),v=Math.fround(b);
      let gaps=[[[u,x],[v,x],[v,y],[u,y]]];
      const height=t=>h0+(t-u)/(v-u)*(h1-h0);
      let faces=0;
      for(const p of pieces){
        if(p.every(q=>q[axis]<=u)||p.every(q=>q[axis]>=v)||
           p.every(q=>q[1-axis]<=x)||p.every(q=>q[1-axis]>=y))continue;
        const delta=Math.max(...p.map(q=>Math.abs(height(q[axis])-q[2])));
        if(delta>.00005)continue;
        maxDelta=Math.max(maxDelta,delta);
        const flat=p.map(q=>[q[axis],q[1-axis]]);
        if(axis===0)flat.reverse();
        gaps=remove(gaps,flat);
        faces++;
      }
      const remaining=gaps.reduce((s,p)=>s+area(p),0);
      assert(remaining<1e-10,`${station} ${name} lite=${lite} ${a}–${b}: ${remaining*1e6} mm² unsupported`);
      total+=2*r*(v-u);
      missing+=remaining;
      profile.push({from:a,to:b,h0,h1,faces});
    }
    return {station,name,axis,centre,width:round(2*r),area:round(total),missingMM2:round(missing*1e6),
      maxDeltaMM:round(maxDelta*1e3),profile};
  });
}
const rows=[...new Set(paths.map(p=>p[0]))].flatMap(station=>{
  const full=inspect(station,false);
  assert.deepEqual(full,inspect(station,true));
  return full;
});
console.log(JSON.stringify(rows));

function drawing(){
  const ink='#193a4b',teal='#08756c',road='#ab5f11',dim='#496373';
  const lines=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1480 960" width="1480" height="960" role="img" aria-labelledby="title desc">',
    '<title id="title">斜路と踊り場の高さ</title>',
    '<desc id="desc">通常と軽量の床面で照合した断面。忠岡と和泉大宮は改札内と改札外を分けて表示。孝子は外階段の前を通る歩道を示す。</desc>',
    '<rect width="1480" height="960" fill="#fff"/><g font-family="Noto Sans CJK JP, Yu Gothic, sans-serif">'];
  function label(x,y,value,size=21,c=ink,align='start',weight=500){
    lines.push(`<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" font-weight="${weight}" fill="${c}">${value}</text>`);
  }
  const box=(x,y,w,h,c)=>lines.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`);
  label(34,53,'斜路と踊り場の高さ',35,ink,'start',700);
  label(34,91,'高さはゲームの線路を基準に、水平距離の1.5倍の縮尺で表示。',21,dim);
  box(932,32,48,7,teal);label(993,43,'駅の斜路と水平部');
  box(1192,32,48,7,road);label(1258,43,'街路への取付部');
  label(34,147,'検査した区間',22);
  const start=352;
  for(const d of [0,5,10,15,20])label(start+d*24,147,d+' m',19,dim,'middle');
  label(969,147,'主な床の高さ（m）',21);
  label(1438,147,'検査幅（mm）',21,ink,'end');
  for(const [i,{station,name,width,profile}] of rows.entries()){
    const y=162+75*i,base=y+65;
    if(i<4||i===8)box(24,y,1432,75,'#f2f6f6');
    for(let d=0;d<=20;d+=5)box(start+d*24,y+5,1,61,'#d2e0e0');
    box(start,base,576,1,'#bdcccc');
    if(i%4===0)label(37,y+47,station,25,ink,'start',700);
    label(177,y+46,name,22);
    const px=t=>round(start+24*(t-profile[0].from));
    const py=h=>round(base-36*h);
    const levels=[];
    for(const {from,to,h0,h1} of profile){
      const c=station==='和泉大宮'&&name.includes('駅前')&&h0<=.71&&h1<h0?road:teal;
      const xy=`${px(from)},${py(h0)} ${px(to)},${py(h1)}`;
      lines.push(`<polygon points="${px(from)},${base} ${xy} ${px(to)},${base}" fill="${c}" fill-opacity=".13"/>`);
      lines.push(`<polyline points="${xy}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`);
      if(!levels.length||Math.abs(levels.at(-1)-h0)>.003)levels.push(h0);
      else levels[levels.length-1]=h0; // Show the landing level at a small lip.
      if(h1!==h0)levels.push(h1);
    }
    label(969,y+46,levels.map(h=>h.toFixed(h===.8765?4:3)).join(' → '),21,ink);
    label(1418,y+46,Math.round(width*1000),23,teal,'end',700);
  }
  label(34,879,'忠岡と和泉大宮はホームから街路へ、孝子の歩道はなんば方から和歌山市方へ読む。孝子の改札へは外段を上がる。',20,dim);
  label(34,918,'橙色は現地の調査値を反映した後、ゲームの街路へ高さを合わせた部分。検査幅は通路の全幅ではない。',20,dim);
  return [...lines,'</g></svg>',''].join('\n');
}
if(process.argv[2]){
  mkdirSync(process.argv[2],{recursive:true});
  writeFileSync(join(process.argv[2],'ramp-floors.svg'),drawing());
}
