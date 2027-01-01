// 写真で合わせた形式固有の断面を、前面の折り返し・側板・屋根へ連続させる。
// 正面と側面でUVと材質を分ける一方、境界の頂点と法線は同じサンプルを使う。
// 高さ・幅は外観用モデル座標。製造寸法や台車・ドア・走行判定は変更しない。
import * as T from 'three';
import type { GeoBatch } from '../batch';
import { ROOF_1000 } from './c1000-layout';
import { crown9000Inset, glass9000Inset } from './c9000-front-shape';
import { Y0, shellGeo, type V2 } from './common';

type Series = '1000' | '2000' | '8000' | '9000';
type Aperture = [number, number, number, number]; // x左, x右, y下, y上
type Outline = {
  edge: V2[]; radius: number; drop: number; slope: number; belly: number; bow: number;
  roofStart: number; leanStart: number; recess: Aperture[]; apron?: {top:number; bottom:number; inset:number; opening:number; tail:number; color:number};
};
const outlines: Record<Series,Outline> = {
  // 1992年製の1002F・1032F。腰から雨樋下まで直立する幅2,744 mmの側板。
  '1000': {edge:[[1.372,Y0],[1.372,1.20],[1.372,1.38],[1.372,1.58],[1.372,1.76],[1.372,2.87],[1.372,3.30],[1.368,3.424],
    [1.339,3.488],[1.244,3.529],[1.016,3.565],[.72,3.589],[.35,3.604],[0,ROOF_1000]],
    // 1502斜め。ガラスの手前で立てた頬と風防のわずかな傾斜を残す。
    radius:.116,drop:.061,slope:.243,belly:.060,bow:.074,roofStart:3.11,leanStart:2.04,recess:[[.550,1.19,1.94,3.18],[-.237,.237,1.788,2.958]],
    apron:{top:Y0-.024,bottom:.316,inset:.105,opening:.72,tail:.89,color:0x7b8993}},
  // 2039F。側窓下と屋根上端の前後の差は1000系より小さい。前面外周の角を丸めすぎない。
  '2000': {edge:[[1.343,Y0],[1.357,1.19],[1.373,1.40],[1.377,1.65],[1.377,2.8],[1.367,3.36],[1.342,3.52],
    [1.269,3.634],[1.115,3.704],[.888,3.74],[.48,3.779],[.21,3.796],[0,3.80]],
    radius:.116,drop:.089,slope:.135,belly:.057,bow:.093,roofStart:3.11,leanStart:2.29,recess:[[.55,1.16,1.97,3.21],[-.25,.25,1.93,3.067]],
    apron:{top:Y0-.047,bottom:.350,inset:.045,opening:.79,tail:.68,color:0x848c89}},
  // 裾絞りと小さな肩のアール。その外に大型の銀色の独立したスカートを持つ。
  '8000': {edge:[[1.334,Y0],[1.379,1.33],[1.409,1.51],[1.415,1.71],[1.415,3.21],[1.404,3.43],
    [1.352,3.570],[1.226,3.665],[1.046,3.723],[.70,3.764],[.325,3.794],[0,3.81]],
    radius:.104,drop:.098,slope:.068,belly:.035,bow:.054,roofStart:3.23,leanStart:2.36,recess:[[.504,1.225,2.222,3.149],[-.229,.229,2.122,2.925]]},
  // 9000系は側壁がほぼ直線。屋根は大きな斜め面でなく、浅い冠形。
  '9000': {edge:[[1.45,Y0],[1.45,1.50],[1.45,2.61],[1.45,3.50],[1.44,3.58],[1.40,3.65],
    [1.33,3.70],[1.20,3.745],[.98,3.785],[.68,3.815],[.35,3.835],[0,3.84]],
    radius:.086,drop:.079,slope:.018,belly:.016,bow:.018,roofStart:3.33,leanStart:2.52,recess:[[-.29,.29,2.10,3.17]],
    apron:{top:Y0-.034,bottom:.292,inset:.055,opening:.82,tail:.75,color:0x8d9695}},
};

const sm=(x:number,a:number,b:number)=>T.MathUtils.smoothstep(x,a,b);
const cols=[...Array.from({length:24},(_,i)=>i/24), 1, ...Array.from({length:13},(_,i)=>1+(i+1)/13)];
function smoothProfile(shape:Outline) {
  const points=shape.edge.map(([x,y])=>new T.Vector3(x,y,0));
  const end=points.at(-2)!;
  points.push(new T.Vector3(-end.x,end.y,0));
  const curve=new T.CatmullRomCurve3(points,false,'centripetal');
  const p:V2[]=[];
  for(let i=0;i<shape.edge.length-1;i++) {
    const a=points[i],b=points[i+1], n=Math.max(3,Math.ceil(a.distanceTo(b)/.071));
    for(let j=0;j<n;j++){
      const v=curve.getPoint((i+j/n)/(points.length-1));
      const x=a.x===b.x?a.x:T.MathUtils.clamp(v.x,Math.min(a.x,b.x),Math.max(a.x,b.x));
      const y=T.MathUtils.clamp(v.y,a.y,b.y);
      if(p.length && y<=p.at(-1)![1]+1e-5)continue;
      p.push([x,y]);
    }
  }
  p.push(shape.edge.at(-1)!);
  return p;
}
const profiles = new Map<Outline,V2[]>();
function profile(shape:Outline){let p=profiles.get(shape);if(!p){p=smoothProfile(shape);profiles.set(shape,p);}return p;}
// 1502の正面では、肩のアールを出た側縁が青帯下辺までほぼ垂直。
// 最大幅を増やさず、先頭面の輪郭だけをそろえ、肩で絞る。
function straightCab1000([w,y]:V2):V2 {
  const bodyWidth=outlines['1000'].edge[5][0];
  const vertical=sm(y,1.345,1.47)*(1-sm(y,3.40,3.526));
  return [T.MathUtils.lerp(w,bodyWidth,vertical),y];
}
const cornerStart1000=3.28;
const upperCorner1000=(y:number)=>sm(y,2.50,cornerStart1000);
function lean(shape:Outline,x:number,y:number,guard=false) {
  const top=shape.edge.at(-1)![1], h=Math.max(0,(Math.min(top,y)-shape.leanStart)/(top-shape.leanStart));
  // Front follows the slightly raked cab, and the roll-under at the blue stripe does not bend its y coordinate.
  const w=shape.edge[5][0], cheek=Math.max(0,Math.abs(x)-.40)/(w-.40);
  const lower=Math.max(0,1.74-y);
  // 1000系の頬を立てる補正は風防の途中まで。上端まで掛けると
  // 両隅が風防より手前に戻り、屋根肩との間に折り返しができる。
  const sideRake=shape===outlines['1000']&&!guard ? 1-.92*sm(cheek,.77,1)*(1-upperCorner1000(y)) : 1;
  let z=shape.slope*h*h*(1.35-.35*h)*sideRake+shape.bow*cheek*cheek+shape.belly*lower*lower;
  if(!guard) {
    z+=.025*Math.max(0,y-shape.roofStart)**2;
    if(shape===outlines['1000']) {
      // オレンジ帯下の浅い段押し。奥に入る上の面と前に出る薄い裾で
      // 丸い大きな頬に見せない。帯・中間車・排障器そのものは変えない。
      z+=.061 * sm(y,1.23,1.28)*(1-sm(y,1.31,1.39)) * (1-.28*cheek);
    }
  }
  return z;
}
function glass(shape:Outline,x:number,y:number) {
  const v=Math.abs(x);
  let d=0;
  for(const [l,r,b,t] of shape.recess){
    const xv=l<0?x:v, ra=.069;
    // 1000系の左右風防は表示器の前まで一枚で通る。黒地の下端で
    // 凹みを打ち切ると庇状の段になるため、表示上端まで徐々に戻す。
    const header=shape===outlines['1000'] && l>0;
    const paneY=header?Math.min(y,t-.10):y;
    const u=Math.abs(xv-(l+r)/2)-(r-l)/2+ra, k=Math.abs(paneY-(b+t)/2)-(t-b)/2+ra;
    const dep=ra-Math.hypot(Math.max(u,0),Math.max(k,0))-Math.min(0,Math.max(u,k));
    d=Math.max(d,.038*sm(dep,.008,.093)*(header?1-sm(y,t-.10,t+.22):1));
  }
  return d;
}

/** Metal face depth, without depressions for windscreen glass. Only use for metal fittings. */
export function commuterMetalSetback(series:Series,x:number,y:number) {return lean(outlines[series],x,y);}

function mesh(xyz:number[], uv:number[], normal:number[], tris:number[]){
  const m=new T.BufferGeometry();
  m.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  m.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  m.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  m.setIndex(tris);return m;
}
type Sample={x:number;y:number;z:number};
function point(shape:Outline,[w,h]:V2,col:number,open=0,under=false):Sample{
  const aa=Math.max(0,Math.abs(col)-1)*Math.PI*.5, a=Math.sin(aa), c=Math.cos(aa);
  const taper=shape===outlines['1000']&&!under ? .022*sm(1.38-h,0,1.38-Y0) : 0;
  const width=w-(taper+shape.radius)*sm(w,0,.72)*(1-a);
  const sign=col<0 || Object.is(col,-0)?-1:1;
  const x=sign*(open+(width-open)*Math.min(1,Math.abs(col)));
  const y=h-shape.drop*sm(h,3.12,shape.edge.at(-1)![1])*(1-a);
  let cabinet = under ? 0 : glass(shape,x,y);
  // 幕より外側も同じ傾きで隅の丸みまで通す。風防の奥行きは
  // 正面の途中で打ち切らず、周方向の円弧に沿って側板に戻す。
  if(!under && shape===outlines['1000'] && Math.abs(x)>1.10)
    cabinet=T.MathUtils.lerp(cabinet,glass(shape,1.10,y),upperCorner1000(y));
  if(!under && shape===outlines['9000']){
    const crown=crown9000Inset(x,y);
    // Curved stainless shoulder: tight outer lip, broad recessed return inside.
    cabinet=Math.max(cabinet,.038*sm(glass9000Inset(x,y),.002,.058))
      +.041*sm(crown,.033,.110)*sm(y,2.12,2.91)*(1-sm(Math.abs(col),1.15,2));
  }
  const z=shape.radius*(1-c)+lean(shape,x,y,under)+cabinet*(1-sm(Math.abs(col),1,1.69));
  return {x,y,z};
}
function normal(L:Sample,R:Sample,B:Sample,U:Sample, sideEnd:boolean) {
  const du=new T.Vector3(R.x-L.x,R.y-L.y,R.z-L.z), dv=new T.Vector3(U.x-B.x,U.y-B.y,U.z-B.z);
  if(sideEnd) dv.z=0;
  const n=dv.cross(du);
  return n.lengthSq()<1e-16 ? new T.Vector3(0,1,0) : n.normalize();
}


// 見付けでは下端まで一続きの排障器。1505号の赤枠外の車体を触らない。
// モハ1004正面の投影では外幅は車体最大幅の約8割、開口は約6割。
// 裾と底を同一の曲面で作り、連結器の開口を角丸に切り抜く（写真を面に貼らない）。
function pressed1000Apron(shape:Outline,zf:number,skirt:NonNullable<Outline['apron']>,b:GeoBatch) {
  type Position = [number,number,number];
  const floor=skirt.bottom+.127, rx=.066, ry=.052, curveTop=floor+ry;
  const sectionW=shape.edge[0][0];
  const width=(y:number)=>sectionW-skirt.inset-.079*(skirt.top-y)-.057*sm(skirt.top-y,.46,.72);
  const aperture=(y:number)=>.831+.010*sm(y,curveTop,.75)-.018*sm(y,.78,skirt.top);
  const tangent=aperture(curveTop)-rx;
  const inner=(y:number)=>y>=curveTop?aperture(y):y>=floor?tangent+rx*Math.sqrt(Math.max(0,1-((y-curveTop)/ry)**2)):tangent;
  const front=(x:number,y:number)=>zf+.030+lean(shape,x,y,true)+.019*(1-sm(y,skirt.bottom,skirt.bottom+.041));
  const coords=(side:number,y:number,c:number):Position=>{
    const aa=Math.max(0,c-1)*Math.PI*.5, st=Math.sin(aa),co=Math.cos(aa);
    const w=width(y)-shape.radius*(1-st);
    const x=side*(inner(y)+(w-inner(y))*Math.min(1,c));
    return [x,y,front(x,y)+shape.radius*(1-co)];
  };
  // Use the same front function, normals, finish and shade for all three areas.
  const fPoint=(x:number,y:number):Position=>[x,y,front(x,y)];
  const d=.0003, shade=new T.Color(skirt.color);
  const position:number[]=[], normal:number[]=[], color:number[]=[];
  function write(v:Position,n:T.Vector3) {
    const k=.81+.19*sm(v[1],skirt.bottom,skirt.bottom+.038);
    position.push(...v);normal.push(n.x,n.y,n.z);color.push(shade.r*k,shade.g*k,shade.b*k);
  }
  const fn=(v:Position)=>new T.Vector3((front(v[0]+d,v[1])-front(v[0]-d,v[1]))/(2*d),
    (front(v[0],v[1]+d)-front(v[0],v[1]-d))/(2*d),-1).normalize();
  const lower=[skirt.bottom,skirt.bottom+.012,skirt.bottom+.031,skirt.bottom+.057,skirt.bottom+.091,floor];
  const rows=[...lower,...Array.from({length:7},(_,i)=>floor+ry*(i+1)/7),.534,.59,.66,.74,.82,.92,skirt.top-.032,skirt.top];
  const profileCols=[...Array.from({length:11},(_,i)=>i/11), 1, ...Array.from({length:12},(_,i)=>1+(i+1)/12),2.12];
  for(const side of [-1,1]){
    const g=rows.flatMap(y=>profileCols.map(c=>{
      const q=coords(side,y,Math.min(2,c));
      if(c>2)q[2]=zf+skirt.tail;
      if(c<=1)return {q,n:fn(q)};
      if(c>=2)return {q,n:new T.Vector3(side,0,0)};
      const l=coords(side,y,c-d),r=coords(side,y,c+d),lo=coords(side,y-d,c),hi=coords(side,y+d,c);
      const u=new T.Vector3(r[0]-l[0],r[1]-l[1],r[2]-l[2]), v=new T.Vector3(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
      return {q,n:v.cross(u).multiplyScalar(side).normalize()};
    }));
    const J=profileCols.length;
    for(let i=1;i<rows.length;i++)for(let j=1;j<J;j++){
      const a=(i-1)*J+j-1,c=a+J;
      for(const k of side>0?[a,c,a+1,a+1,c,c+1]:[a,a+1,c,a+1,c+1,c]){
        const m=g[k];write(m.q,m.n);
      }
    }
  }
  const I=26;
  const bridge=lower.flatMap(y=>Array.from({length:I+1},(_,j)=>fPoint((j/I*2-1)*tangent,y)));
  for(let i=1;i<lower.length;i++)for(let j=1;j<=I;j++){
    const a=(i-1)*(I+1)+j-1,c=a+I+1;
    for(const k of [a,c,a+1,a+1,c,c+1]){const v=bridge[k];write(v,fn(v));}
  }
  b.addColored('paint',position,normal,color);
  // Recessed return along the U opening, joined to the same tangent at the base.
  const a:Position[]=[...rows.slice(lower.length-1).reverse().map(y=>fPoint(-inner(y),y)),
    ...Array.from({length:20},(_,j)=>fPoint(tangent*((j+1)/21*2-1),floor)),
    ...rows.slice(lower.length-1).map(y=>fPoint(inner(y),y))];
  const back=([x,y,z]:Position):Position=>[x,y,z+.071];
  const recess:number[]=[];
  for(let i=1;i<a.length;i++){
    const l=a[i-1],r=a[i];recess.push(...l,...back(l),...r,...r,...back(l),...back(r));
  }
  b.addTris('paint',recess,0x505c65);
  // Dark bottom return gives the broad panel thickness in a rail-height view.
  const under:number[]=[];
  for(let j=1;j<=I;j++){
    const l=fPoint((j-1-I/2)/I*2*tangent,skirt.bottom),r=fPoint((j-I/2)/I*2*tangent,skirt.bottom);
    under.push(...l,...r,...back(l),...r,...back(r),...back(l));
  }
  b.addTris('paint',under,0x3f4a52);
}

/** Index-buffered front mesh with reserved glass wells and the same vertex normals as the outer shell. */
export function continuousCommuterShell(series:Series,L:number,hw:number,head:boolean,b:GeoBatch) {
  const shape=outlines[series], p=profile(shape), TOP=shape.edge.at(-1)![1], zf=-L/2;
  if(!head) return {shell:shellGeo(p,[{z:zf,inset:0},{z:-zf,inset:0}],TOP,L), endSection:p};
  const shell=shellGeo(p,[{z:zf,inset:0},{z:zf+1.09,inset:0},{z:-zf,inset:0}],TOP,L);
  const shellPos=shell.getAttribute('position'),shellUV=shell.getAttribute('uv'), shellNormal=shell.getAttribute('normal');
  const N=2*p.length-1, xyz:number[]=[], uv:number[]=[], nrm:number[]=[], tris:number[]=[];
  const all = [...cols.slice(1).reverse().map(q=>-q),...cols];
  const slots=all.length;
  const at=(i:number,col:number):Sample=>{
    const xy=p[Math.max(0,Math.min(p.length-1,i))];
    return point(shape,series==='1000'?straightCab1000(xy):xy,col);
  };
  const eps=1e-4;
  for(let i=0;i<p.length;i++) for(let j=0;j<slots;j++){
    const u=all[j], q=at(i,u), sideEnd=Math.abs(u)===2, apex=sideEnd&&i===p.length-1;
    const n=apex?new T.Vector3(0,1,0):normal(at(i,u-eps),at(i,u+eps),at(i-1,u),at(i+1,u),sideEnd);
    xyz.push(q.x,q.y,zf+q.z); uv.push((hw-q.x)/(2*hw),(q.y-Y0)/(TOP-Y0));nrm.push(n.x,n.y,n.z);
    if(i&&j) {const d=xyz.length/3-1,a=d-slots-1,c=d-1;
      if(i!==p.length-1 || Math.abs(all[j])>1)tris.push(a,c,a+1,a+1,c,d);
      else tris.push(a,c,a+1);
    }
    if(sideEnd){
      const k=u>0?i:N-i-1;
      shellPos.setXYZ(k,q.x,q.y,zf+q.z);shellUV.setX(k,q.z/L);
      for(let rr=0;rr<3;rr++)shellNormal.setXYZ(k+rr*N,n.x,n.y,n.z);
    }
  }
  const skirt=shape.apron;
  if(skirt&&series==='1000') pressed1000Apron(shape,zf,skirt,b);
  else if(skirt) {
    for(const side of [-1,1]) {
      const xyz:number[]=[],nrm:number[]=[],colors:number[]=[];
      const rows=[skirt.bottom,skirt.bottom+.012,skirt.bottom+.038,skirt.bottom+.095,skirt.bottom+.165,skirt.bottom+.259,
        skirt.bottom+.369,skirt.bottom+.52,skirt.top-.033,skirt.top].sort((a,b)=>a-b);
      const width0=p[0][0], inner=(h:number)=>skirt.opening+.072*sm(skirt.top-h,.43,.72);
      const profile=(h:number):V2=>[width0-skirt.inset-.091*(skirt.top-h)-.075*sm(skirt.top-h,.46,.72),h];
      const gcols=[...cols,2.10];const nx=gcols.length;
      const qp=(h:number,c:number)=>{
        const surf=point(shape,profile(h),side*Math.min(2,c),inner(h),true);
        if(c>2)surf.z=skirt.tail;
        return surf;
      };
      const cached=rows.flatMap(h=>gcols.map(c=>{
        const q=qp(h,c), lo=c<2?c-eps:c,hi=c<2?c+eps:2.10;
        let n=normal(qp(h,lo),qp(h,hi),qp(h-eps,c),qp(h+eps,c),c>=2);
        if(side<0)n.negate();
        if(c>=2)n.set(side,0,0);
        return {q,n,h};
      }));
      const write=(i:number)=>{
        const {q,n,h}=cached[i];const dark=1-.23*sm(skirt.top-h,.62,.73),col=new T.Color(skirt.color).multiplyScalar(dark);
        xyz.push(q.x,q.y,zf+q.z+.033);nrm.push(n.x,n.y,n.z);colors.push(col.r,col.g,col.b);
      };
      for(let i=1;i<rows.length;i++)for(let j=1;j<nx;j++){
        const a=(i-1)*nx+j-1,c=a+nx;const f=side>0?[a,c,a+1,a+1,c,c+1]:[a,a+1,c,a+1,c+1,c];f.forEach(write);
      }
      // The upper gap is the original separate skirt, not a dark mark painted over a single billet.
      b.addColored('paint',xyz,nrm,colors);
    }
  }
  return {shell,face:mesh(xyz,uv,nrm,tris),endSection:p};
}

/** 1000系の風防外周。窓の上隅だけは屋根肩より緩い丸みでつなぐ。 */
export function fascia1000Outline(clearance:number,inner:number,bottom:number):V2[] {
  const p=profile(outlines['1000']).map(straightCab1000);
  // 肩の最小曲率半径より縁幅が大きく、等距離の内側線はここで逆走する。
  // 1702・1031の外隅に合わせ、側縁の接線から屋根の勾配まで円弧で補間。
  const r=.273, side=outlines['1000'].edge[5][0];
  for(const q of p) {
    const rise=q[1]-cornerStart1000;
    if(rise>0 && rise<r && q[0]>1.15)q[0]=side-r+Math.sqrt(r*r-rise*rise);
  }
  const curve=p.map(([x,y],i):V2=>{
    const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
    return [x-clearance*dy/d,y+clearance*dx/d];
  });
  const edge:V2[]=[];
  for(let i=1;i<curve.length;i++){
    const [x,y]=curve[i], [ax,ay]=curve[i-1];
    if(y<bottom)continue;
    if(ay<bottom){const t=(bottom-ay)/(y-ay);edge.push([T.MathUtils.lerp(ax,x,t),bottom]);}
    if(x<inner) {
      const t=(inner-ax)/(x-ax);
      edge.push([inner,T.MathUtils.lerp(ay,y,t)]);
      break;
    }
    edge.push([x,y]);
  }
  return [[inner,bottom],...edge];
}
