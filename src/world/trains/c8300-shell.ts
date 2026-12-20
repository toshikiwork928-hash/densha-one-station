// 8300系の運転室外板とスカート。同じ断面・前後の絞り・法線で接続し、
// 分割線は輪郭を変えない薄い目地だけにする。数値は写真からの近似で製造寸法ではない。
import * as THREE from 'three';
import type { GeoBatch } from '../batch';
import { Y0, shellGeo, type V2 } from './common';

const R = .158, TOP = 3.84, HW = 1.45, ARC = 12, FLAT = 24;
export const SECTION_8300: V2[] = [
  [1.359,Y0],[1.379,1.156],[1.427,1.382],[1.446,1.524],[HW,1.595],
  [HW,1.76],[HW,3.25],[HW,3.443],[1.444,3.51],[1.427,3.568],[1.385,3.621],
  [1.311,3.675],[1.186,3.725],[.937,3.777],[.52,3.819],[.255,3.835],[0,TOP],
];
const WIDTH = SECTION_8300[0][0];
const TAPER = (SECTION_8300[1][0] - WIDTH) / (SECTION_8300[1][1] - Y0);
const BELLY = .34;
const DROP = .69;

/** 屋根中心と側面を含む滑らかな片断面。長い垂直面では不要な膨らみを出さない。 */
function profile() {
  const p = SECTION_8300.map(([x,y])=>new THREE.Vector3(x,y,0));
  p.push(new THREE.Vector3(-.255,3.835,0));
  const curve = new THREE.CatmullRomCurve3(p,false,'centripetal');
  const out: V2[] = [];
  for(let i=0;i<SECTION_8300.length-1;i++) {
    const a=p[i], b=p[i+1], steps=i===0?1:Math.max(2,Math.ceil((b.y-a.y)/.108));
    for(let j=0;j<steps;j++) {
      const point=curve.getPoint((i+j/steps)/(p.length-1));
      out.push([a.x===b.x?a.x:Math.min(HW,point.x),point.y]);
    }
  }
  out.push([0,TOP]);
  return out;
}
const PROFILE=profile();

/** 継ぎ目では寸法も傾きも車体下端と同値。下端だけ巻き込む。 */
export function skirtWidth8300(y:number) {
  const t=Y0-y;
  return WIDTH-TAPER*t-.018*t*t-.052*(t/.686)**9;
}

export function setback8300(x:number,y:number) {
  const d=Math.max(0,Y0-y);
  const lower=BELLY*Math.max(0,1.56-Math.max(Y0,y))**2
    + 2*BELLY*(1.56-Y0)*d - .109*d*d + .037*(d/.686)**9;
  return .187*Math.max(0,Math.abs(x)-.442)**2 + lower + .13*Math.max(0,y-3.14)**2;
}

type Section = { width:number; y:number; inset:number; drop:number; slope:number; rise:number; insetSlope:number; dropSlope:number };

function contour(i:number):Section {
  const [width,y]=PROFILE[i], a=PROFILE[Math.max(0,i-1)], b=PROFILE[Math.min(PROFILE.length-1,i+1)];
  const inset=(x:number)=>R*THREE.MathUtils.smoothstep(x,0,.8);
  const drop=(h:number)=>DROP*R*THREE.MathUtils.smoothstep(h,3.03,TOP);
  return {width,y,inset:inset(width),drop:drop(y),slope:i===0?TAPER:b[0]-a[0],rise:i===0?1:i===PROFILE.length-1?0:b[1]-a[1],
    insetSlope:inset(b[0])-inset(a[0]),dropSlope:drop(b[1])-drop(a[1])};
}

function lower(y:number):Section {
  const d=Y0-y;
  return {width:skirtWidth8300(y),y,inset:R,drop:0,slope:TAPER+.036*d+.052*9/.686*(d/.686)**8,
    rise:1,insetSlope:0,dropSlope:0};
}

/** 前面格子から先頭の隅を回って側面へ。法線を偏微分から決めるので
 * 格子の幅が変わっても角の光沢が途切れず、端では側面断面の法線に一致する。 */
function sample(p:Section, col:number, inner=0) {
  const a=Math.max(0,col-FLAT)*Math.PI/(2*ARC), s=Math.sin(a), c=Math.cos(a);
  const u=Math.min(col/FLAT,1);
  const x=inner+(p.width-p.inset*(1-s)-inner)*u, y=p.y-p.drop*(1-s);
  const z=R*(1-c)+setback8300(x,y);
  const zx=.374*Math.max(0,x-.442), d=Math.max(0,Y0-y);
  const zy=y>=Y0?-.68*Math.max(0,1.56-y)+.26*Math.max(0,y-3.14)
    :-2*BELLY*(1.56-Y0)+.218*d-.037*9/.686*(d/.686)**8;
  const normal=new THREE.Vector3(zx,zy,-1);
  if(col>FLAT) {
    const dx=p.inset*c, dy=p.drop*c, dz=R*s+zx*dx+zy*dy;
    const sx=p.slope-p.insetSlope*(1-s), sy=p.rise-p.dropSlope*(1-s);
    normal.set(sx,sy,zx*sx+zy*sy).cross(new THREE.Vector3(dx,dy,dz));
  }
  return {x,y,z,n:normal.normalize()};
}

// 8411のスカート内側は垂直な穴ではない。下に向かって左右の脚が中央へ寄り、
// その開口側を、外側の銀面から斜めに折り込んでいる。上端は車体の断面を変えない。
const APRON_FOOT=.364, APRON_INNER=14, APRON_BACK=1.013, APRON_SEAM=.012;
const APRON_OPEN=(WIDTH-R)*APRON_INNER/FLAT;

function apronPoint(y:number, col:number) {
  const d=Y0-y, t=d/(Y0-APRON_FOOT);
  const open=APRON_OPEN-.089*t+.022*THREE.MathUtils.smoothstep(t,.929,1);
  const section=lower(y), front=section.width-R;
  const reshape=THREE.MathUtils.smoothstep(d,.022,.116);
  const flatStep=(front-open)/(FLAT-APRON_INNER);
  const foldAt=(v:number)=>1.0008-.362*v;
  const crease=THREE.MathUtils.lerp(open+(20-APRON_INNER)*flatStep,foldAt(t),reshape);
  const radius=THREE.MathUtils.lerp(flatStep,Math.min(.034,(crease-open)*.45),reshape);
  // 折り目を横切る頂点列を毎段同じ位置関係で配置。斜面のハイライトを階段状にしない。
  const stops=[[APRON_INNER,open],[19,crease-radius],[20,crease],[21,crease+radius],[FLAT,front]];
  let x=front;
  for(let i=1;i<stops.length;i++) {
    const [a,lo]=stops[i-1], [b,hi]=stops[i];
    if(col<=b) { x=THREE.MathUtils.lerp(lo,hi,(col-a)/(b-a)); break; }
  }
  const core=(x-open)/(front-open)*FLAT;
  // 車体直下は空が遮られるので、薄い目地とは別に短く減衰する接触陰を与える。
  // 左右を塗り分けず、開口の折り込みによる遮蔽だけを露出量として保持する。
  const exposure=1-.46*Math.exp(-d/.044);
  const p={...sample(section,col<=FLAT?core:Math.min(FLAT+ARC,col),open),exposure};
  if(col>FLAT+ARC) p.z=APRON_BACK-.288*THREE.MathUtils.smoothstep(t,.04,1);
  if(col>FLAT||d<=APRON_SEAM+.0003) return p;
  const fold=(x:number,h:number) => {
    const hDrop=Y0-h, v=hDrop/(Y0-APRON_FOOT);
    const on=THREE.MathUtils.smoothstep(hDrop,.022,.116);
    const depth=foldAt(v)-x, r=.033;
    const bent=depth< -r?0:depth<r?(depth+r)**2/(4*r):depth;
    return .80*bent*on;
  };
  const recess=fold(p.x,y);
  p.z+=recess;
  p.exposure-=.63*THREE.MathUtils.smoothstep(recess,.006,.064);
  const e=.0002;
  const fx=(fold(p.x+e,y)-fold(p.x-e,y))/(2*e);
  const fy=(fold(p.x,y+e)-fold(p.x,y-e))/(2*e);
  p.n.set(p.n.x-p.n.z*fx,p.n.y-p.n.z*fy,p.n.z).normalize();
  return p;
}

export function body8300(L:number,head:boolean,batch:GeoBatch) {
  const zf=-L/2;
  if (!head) return {shell:shellGeo(SECTION_8300,[{z:zf,inset:0},{z:-zf,inset:0}],TOP,L)};
  const shell=shellGeo(PROFILE,[{z:zf,inset:0},{z:zf+.83,inset:0},{z:-zf,inset:0}],TOP,L);
  const pos=shell.getAttribute('position'), norm=shell.getAttribute('normal'), tex=shell.getAttribute('uv');
  const count=PROFILE.length*2-1, cols=FLAT+ARC;
  const xyz:number[]=[], uv:number[]=[], normals:number[]=[], colors:number[]=[], indices:number[]=[];
  const point=(p:ReturnType<typeof sample>, sign:number, exposure=1) => {
    xyz.push(sign*p.x,p.y,zf+p.z);
    normals.push(sign*p.n.x,p.n.y,p.n.z);
    colors.push(exposure,exposure,exposure);
    uv.push((HW-sign*p.x)/(2*HW),Math.max(0,(p.y-Y0)/(TOP-Y0)));
  };
  const join=(a:number,stride:number,sign:number)=>{
    const c=a+stride;
    if(sign===1) indices.push(a,c,a+1,a+1,c,c+1);
    else indices.push(a,a+1,c,a+1,c+1,c);
  };
  for(let i=0;i<PROFILE.length;i++) {
    const p=contour(i);
    for(let j=-cols;j<=cols;j++) {
      const s=sample(p,Math.abs(j)), sign=j<0?-1:1;
      point(s,sign);
      if(i && j>-cols) join(xyz.length/3-2-(2*cols+1),2*cols+1,1);
      if(Math.abs(j)!==cols) continue;
      const k=sign>0?i:count-1-i;
      pos.setXYZ(k,sign*s.x,s.y,zf+s.z);
      tex.setX(k,s.z/L);
      for(let r=0;r<3;r++) norm.setXYZ(k+r*count,sign*s.n.x,s.n.y,s.n.z);
    }
  }
  // カプラーと機器はそのまま見えるように、左右の脚だけを別々に張る。
  // 目地行を面に共有して浮いた隙間やZファイトを作らない。
  const rows=[APRON_FOOT,.375,.39,.41,.44,.48,.52,.56,.60,.66,.72,.78,.84,.90,.954,.979,1.004,1.023,Y0-APRON_SEAM,Y0];
  for(const sign of [-1,1]) {
    const stride=cols-APRON_INNER+2;
    for(let i=0;i<rows.length;i++) {
      for(let j=APRON_INNER;j<=cols+1;j++) {
        const p=apronPoint(rows[i],j);
        point(p,sign,p.exposure);
        if(i && j>APRON_INNER) join(xyz.length/3-2-stride,stride,sign);
      }
    }
    // 内側には薄い返しをつける。平板の切り口や、開口を塞ぐ前板を置かない。
    const edge:number[]=[];
    const atEdge=(i:number,back:boolean)=>{
      const y=rows[i], p=apronPoint(y,APRON_INNER);
      return [sign*(p.x+(back ? .019 : 0)),y,zf+p.z+(back ? .067 : 0)];
    };
    for(let i=1;i<rows.length;i++) {
      const a=atEdge(i,false), b=atEdge(i-1,false), c=atEdge(i,true), d=atEdge(i-1,true);
      const triangles=[a,b,c,c,b,d];
      if(sign<0) triangles.reverse();
      edge.push(...triangles.flat());
    }
    batch.addTris('paint',edge,0x6e777b);

    // 実車の水平の分割線。旧版の31mmの黒帯ではなく、銀面を横切る細い目地。
    const seam:number[]=[];
    const at=(j:number,y:number)=>{
      const p=apronPoint(y,j), eps=.0013;
      return [sign*(p.x+p.n.x*eps),p.y+p.n.y*eps,zf+p.z+p.n.z*eps];
    };
    for(let j=APRON_INNER+1;j<=cols+1;j++) {
      const a=at(j-1,Y0), c=at(j,Y0), e=at(j-1,Y0-APRON_SEAM), f=at(j,Y0-APRON_SEAM);
      const triangles=[a,c,e,e,c,f];
      if(sign<0) triangles.reverse();
      seam.push(...triangles.flat());
    }
    batch.addTris('paint',seam,0x292c2c);
  }
  const face=new THREE.BufferGeometry();
  face.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  face.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  face.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  face.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  face.setIndex(indices);
  return {shell,face};
}
