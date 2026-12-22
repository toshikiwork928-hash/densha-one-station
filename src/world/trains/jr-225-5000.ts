import { addIntercarGangways } from './intercar-gangways';
import { animatePassengerDoors } from './door-motion';
// JR西日本225系5000番台・HF409相当の外観。5100番台の額・LED一体器を流用しない。
// 走行長・出現条件は空港線側の既存定義を使用。写真は制作時の参照のみ。
import * as THREE from 'three';
import { JR_CAR_LENGTH } from '../airport-jr-plan';
import { mobileDisplay } from '../../env/settings';
import { GeoBatch, M, P } from '../batch';
import { registerSceneryCar, type TrainCar } from '../train-models';
import { Y0, addEndWall, addSingleArm, addUnderfloor, adder, canvasTexture, curvedCab,
  cv, envMap, faceSheet, paintDoor, roundRings, shellGeo, sideSheet, type SheetMaps, type V2 } from './common';

const LB = JR_CAR_LENGTH - .50, Z = LB / 2, H = 3.755, W = 1.475, CORNER = .160;
const STOPS = [-6.46, 0, 6.46] as const;
const half: V2[] = [[1.288,Y0],[1.384,1.19],[1.435,1.46],[1.468,1.83],[W,2.27],[1.467,2.83],
  [1.445,3.21],[1.426,3.40],[1.392,3.50],[1.315,3.596],[1.192,3.664],[1.018,3.708],
  [.763,3.732],[.421,3.748],[0,H]];
const ramp = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

function noseOffset(x: number, y: number) {
  const a = Math.abs(x);
  // 5000番台の風防と貫通扉はほぼ鉛直。曲率はガラス面全体でなく、上の額に集中。
  // 風防の高さで前後差は約2cm、屋根への肩だけもう一段丸める（ゲーム座標）。
  const forehead = .028 * ramp(2.24,3.50,y)+.076*ramp(3.53,3.74,y);
  const shoulder = .156 * ramp(.65,1.38,a) * (.70 + .30 * ramp(1.6,3.05,y));
  const shin = .029 * (1 - ramp(1.26,1.82,y));
  const recess = .018 * ramp(.39,.55,a) * (1-ramp(1.19,1.32,a))
    * ramp(2.35,2.46,y) * (1-ramp(3.49,3.58,y));
  return forehead + shoulder + shin + recess;
}
const frontZ = (x: number, y: number) => -Z + noseOffset(x,y);
function exterior() {
  const side = shellGeo(half,[...roundRings(-Z,CORNER,1,7), {z:-Z+.45,inset:0}, {z:-Z+.9,inset:0},
    {z:-Z+1.57,inset:0},{z:Z,inset:0}],H,LB,.43);
  const p = side.getAttribute('position'), uv = side.getAttribute('uv');
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    p.setZ(i,z + noseOffset(x,y)*(1-ramp(-Z,-Z+1.57,z)));
    // 幕板・側板の継ぎ目は未変形の位置でそろえる。
    uv.setXY(i, (z+Z)/LB,(y-Y0)/(H-Y0));
  }
  side.computeVertexNormals();
  const face = curvedCab(half,CORNER,H,W,frontZ,.43);
  return {side,face,mid:shellGeo(half,[{z:-Z,inset:0},{z:Z,inset:0}],H,LB)};
}

function linear(s: ReturnType<typeof sideSheet>, y0: number, y1: number, stops: readonly [number,string][]) {
  const gr = s.c.createLinearGradient(0,s.Y(y1),0,s.Y(y0));
  for(const [pos,c] of stops) gr.addColorStop(pos,c);
  return gr;
}
export function paint225Side(cab: boolean, toilet: boolean, open: boolean): SheetMaps {
  const s=sideSheet(LB,H,1936,256);
  s.base(linear(s,Y0,H,[[0,'#b2b7b8'],[.11,'#dbe0df'],[.23,'#b5bdbf'],[.62,'#cdd1d1'],[.88,'#aab1b1'],[1,'#828b8b']]),.44,.52);
  // 窓周囲は薄い青灰色、飾り帯は白～青の細点。幅の広い横縞や前面青帯ではない。
  const stripL=cab ? -Z+1.99 : -Z, stripR=Z;
  s.rect(stripL,stripR,1.93,3.02,'#a2b2ba',.49,.31);
  s.rect(-Z,Z,3.357,3.389,'#d5dbd9',.42,.42);
  s.rect(-Z,Z,3.335,3.352,'#8d9899',.57,.28);
  s.rect(-Z,Z,1.309,1.327,'#9da7a7',.57,.41);
  s.rect(-Z,Z,1.113,1.139,'#697271',.56,.40);
  s.rect(-Z,Z,1.139,1.163,'#a6adaa',.42,.45);
  const stripe = (a: number,b: number,slant=false) => {
    const g=s.c;
    const x0=s.X(a), x1=s.X(b), y0=s.Y(1.915), y1=s.Y(1.46);
    g.save();g.beginPath();
    const left=slant?s.X(a+.48):x0, bottom=slant ? s.X(a+.06) : x0;
    g.moveTo(left,y0);g.lineTo(x1,y0);g.lineTo(x1,y1);g.lineTo(bottom,y1);g.closePath();g.clip();
    const gr=g.createLinearGradient(0,y0,0,y1);
    gr.addColorStop(0,'#f0f3ef');gr.addColorStop(.24,'#b7cee0');gr.addColorStop(.66,'#597cab');gr.addColorStop(1,'#195293');
    g.fillStyle=gr;g.fillRect(x0-1,y0,x1-x0+1,y1-y0);
    g.fillStyle='rgba(241,249,251,.34)';
    for(let j=2;j<y1-y0-3;j+=2) for(let x=Math.floor(x0)-4;x<x1;x+=3) {
      g.fillRect(x+(j%4===2?1:0),y0+j,1,j<8?1:.65);
    }
    g.restore();
  };
  stripe(stripL-.44,stripR,cab);
  const window=(a:number,b:number,smaller=false) => {
    const y0=smaller?2.045:1.974,y1=smaller?2.947:3.021;
    s.rect(a-.037,b+.037,y0-.035,y1+.035,'#cdd1ca',.40,.38,.060);
    s.rect(a-.02,b+.02,y0-.021,y1+.02,'#414a49',.58,.09,.056);
    s.glass(a,b,y0,y1,'',.060,['#688182','#2d4647']);
    // 上部の枠と下部のパッキン、車内クロスシートの背が窓越しに少し見える。
    s.rect(a+.04,b-.04,y1-.063,y1-.042,'rgba(210,225,220,.22)');
    s.rect(a+.045,b-.045,y0+.025,y0+.045,'rgba(19,34,33,.53)');
    for(let x=a+.22;x<b-.10;x+=.47) s.rect(x-.12,x+.12,y0+.05,y0+.25,'rgba(27,55,62,.34)',undefined,undefined,.031);
    s.emit(a+.034,b-.034,y0+.035,y1-.035,'#856d59');
  };
  for(const center of [-3.23,3.23]) {
    window(center-1.94,center-1.04);
    window(center-.96,center+.96);
    window(center+1.04,center+1.94);
    s.rect(center-.018,center+.018,1.978,3.018,'#557171',.46,.18);
  }
  const rear = (toilet ? 1.56 : 1.89);
  if(!toilet) window(Z-2.54,Z-.54);
  else { s.rect(Z-2.52,Z-2.52+rear,1.96,3.025,'#a6b3b8',.48,.3); s.rect(Z-.89,Z-.57,2.29,2.76,'#a3a9a7',.58,.21,.025); }
  if(!cab) window(-Z+.54,-Z+2.54);
  else {
    const c=-Z+.97;
    s.rect(-Z,-Z+1.54,Y0,3.42,linear(s,Y0,3.42,[[0,'#cad0cd'],[.65,'#a6afaf'],[1,'#9aa3a3']]),.50,.28);
    s.rect(c-.347,c+.347,1.18,3.30,'#56615f',.52,.22,.022);
    s.rect(c-.319,c+.319,1.212,3.274,'#aab0ac',.44,.36,.017);
    s.rect(c-.235,c+.235,1.93,2.976,'#d7dbd4',.37,.44,.051);
    s.cabGlass(c-.197,c+.197,1.979,2.930,'',.037,['#506665','#263835']);
    s.rect(c+.250,c+.298,1.83,1.875,'#c7d0ca',.29,.54,.012);
    s.rect(c-.410,c-.380,1.48,2.13,'#b2b8b0',.39,.54,.013);
    s.rect(c+.389,c+.420,1.50,2.18,'#626d69',.46,.42,.013);
    s.emit(-Z,-Z+1.58,1.18,3.51,'#000');
  }
  for(const d of STOPS) {
    const a=d-.652,b=d+.652;
    s.rect(a-.048,b+.048,1.134,3.172,'#757e7c',.47,.47,.03);
    if(open) paintDoor(s,d,1.304,3.135,[1.995,2.991],'#c3c9c5',true,true,.44);
    else {
      s.rect(a,b,1.162,3.134,linear(s,1.162,3.134,[[0,'#cbd2cd'],[.52,'#adb5b1'],[1,'#c3c7c0']]),.41,.50);
      stripe(a+.018,b-.018);
      for(const leaf of [-1,1]) {
        const u=d+leaf*.313;
        s.rect(u-.215,u+.215,1.978,3.064,'#686f68',.55,.16,.066);
        s.glass(u-.184,u+.184,2.025,3.025,'',.054,['#5b716e','#294744']);
        s.rect(u-.086,u+.086,2.458,2.529,'#bbc3ad',.64,.08,.02);
        s.emit(u-.155,u+.155,2.063,3.001,'#746456');
      }
      s.rect(d-.017,d+.017,1.183,3.133,'#353d39',.63,.21);
      s.rect(a+.02,a+.041,1.183,3.13,'#d7dbd2',.44,.39);
      s.rect(b-.043,b-.020,1.183,3.13,'#78817d',.49,.38);
    }
    s.rect(a+.04,b-.04,1.143,1.175,'#a18b58',.50,.46);
  }
  // 種別幕と行先LEDは別の凹み。文字は別ポリゴンなので逆側も鏡文字にならない。
  for(const [a,b] of [[3.38,3.69],[3.76,4.29]]) {
    s.rect(a-.04,b+.04,3.075,3.295,'#c5ccca',.40,.51,.025);
    s.rect(a,b,3.102,3.265,'#141b1b',.44,.09,.020);
  }
  for(const x of [-2.56,2.02]) {
    s.rect(x-.032,x+.032,3.12,3.19,'#7d5550',.42,.19,.028);
    s.rect(x-.018,x+.012,3.155,3.176,'#b68775',.47,.08,.014);
  }
  return s.textures();
}

function cabMask(s: ReturnType<typeof faceSheet>) {
  const pts: V2[]=[[-1.24,3.373],[-1.184,3.50],[-1.05,3.573],[-.82,3.602],[0,3.606],[.82,3.602],
    [1.05,3.573],[1.184,3.50],[1.24,3.373],[1.246,2.91],[1.216,2.64],[1.142,2.456],
    [1.016,2.254],[.823,2.062],[.613,1.898],[.445,1.819],[.225,1.801],[0,1.793],
    [-.225,1.801],[-.445,1.819],[-.613,1.898],[-.823,2.062],[-1.016,2.254],[-1.142,2.456],[-1.216,2.64],[-1.246,2.91]];
  s.poly(pts,'#333d42',.46,.15);
}
function paintCab(destination: string): SheetMaps {
  const s=faceSheet(W,H,768,768);
  s.base(linear(s,Y0,H,[[0,'#dce1df'],[.104,'#a3afae'],[.24,'#c0c5c1'],[.61,'#c1c8c5'],
    [.81,'#e0e4db'],[.927,'#838d8b'],[.971,'#bbc3bb'],[1,'#cdd4d1']]),.44,.35);
  // 低い銀縁を残し、黒面下端はガラスとは別のなだらかなUを描く。
  s.rect(-W,W,Y0,1.086,'#84918b',.42,.26);
  s.rect(-W,W,1.086,1.148,'#b1bcb4',.42,.34);
  s.rect(-W,W,1.148,1.161,'#dde3d9',.40,.41);
  cabMask(s);
  for(const k of [-1,1]) {
    const sg=(x: number)=>k*x;
    const main:V2[]=[[sg(.405),2.467],[sg(.97),2.468],[sg(1.093),2.5],[sg(1.192),2.678],
      [sg(1.202),3.272],[sg(1.117),3.456],[sg(.97),3.518],[sg(.405),3.527]];
    s.poly(main,'#172222',.32,.06);
    const inner:V2[]=[[sg(.433),2.496],[sg(.99),2.498],[sg(1.082),2.539],[sg(1.16),2.698],
      [sg(1.171),3.254],[sg(1.089),3.409],[sg(.959),3.467],[sg(.433),3.469]];
    const gr=linear(s,2.495,3.47,[[0,'#223638'],[.26,'#273c3a'],[.48,'#526767'],[.59,'#3d514e'],[.82,'#243533'],[1,'#344744']]);
    const g=s.c;
    g.save();g.beginPath();
    inner.forEach(([x,y],i)=>i?g.lineTo(s.X(x),s.Y(y)):g.moveTo(s.X(x),s.Y(y)));
    g.closePath();g.clip();g.fillStyle=gr;g.fillRect(0,0,s.W,s.H);
    s.rect(sg(.433),sg(1.19),2.51,2.595,'#21302d');
    s.rect(sg(.98),sg(1.071),2.58,3.06,'rgba(122,148,144,.13)');
    s.rect(sg(.457),sg(.488),2.53,3.11,'rgba(134,147,138,.15)');
    s.rect(sg(.52),sg(.93),2.51,2.723,'rgba(35,57,53,.42)',undefined,undefined,.05);
    g.restore();
    s.rect(sg(.52),sg(1.10),3.23,3.456,'#111819',.32,.10,.033);
    s.rect(sg(.541),sg(1.073),3.262,3.424,'#151d1d',.46,.08,.012);
    // 離合集合は実列車番号を持たないので、運番窓だけ設けて架空番号は表示しない。
    if(k===-1) s.text(destination,-.812,3.335,destination.length>4?.101:.127,'#e7a453',700);
    // 小型表示は前面の黒地を光らせず、文字への反射だけを残す。
    if(k===-1)s.emit(sg(.55),sg(1.069),3.28,3.39,'#342310');
  }
  // 中央貫通扉。下部の銀色は両ほほに続き、扉上だけに種別の独立した幕。
  s.rect(-.397,.397,1.267,3.566,'#202829',.49,.12,.035);
  s.rect(-.368,.368,1.294,3.545,'#3b4447',.46,.16,.029);
  s.rect(-.367,.367,1.294,1.801,'#b7bdb7',.42,.43);
  s.rect(-.309,.309,1.335,1.438,'#9fa9a3',.52,.45,.023);
  s.rect(-.286,.286,1.854,3.164,'#191f20',.52,.12,.037);
  s.glass(-.245,.245,1.906,3.108,'',.031,['#4b6260','#243633']);
  s.emit(-.28,.28,1.856,3.168,'#000');
  s.rect(-.272,.272,1.781,1.845,'#525d5b',.42,.21,.020);
  s.rect(-.333,.333,3.277,3.533,'#121819',.36,.11,.034);
  s.rect(-.304,.304,3.301,3.512,linear(s,3.301,3.512,[[0,'#a9ccf1'],[.5,'#a1c3e8'],[1,'#688bb0']]),.51,.03,.01);
  s.rect(-.278,-.159,3.349,3.486,'#235686',.58,.04,.008);
  s.text('S',-.217,3.418,.111,'#ebf0ee');
  s.text('関空快速',.063,3.430,.115,'#102f51');
  s.text('Airport Rapid',.055,3.338,.050,'#163855');
  s.emit(-.31,.31,3.307,3.502,'#242c34');
  return s.textures();
}

// 投影ではなく前面の座標系に沿う形状。独立した灯具ガスケット・レンズ面・ワイパー。
function pad(b:GeoBatch,key:string,points:V2[],offset:number,color:number) {
  const triangles = THREE.ShapeUtils.triangulateShape(points.map(([x,y])=>new THREE.Vector2(x,y)),[]);
  const positions:number[]=[];
  for(const indices of triangles) {
    const ordered = [...indices].reverse();
    for(const i of ordered) {const [x,y]=points[i];positions.push(x,y,frontZ(x,y)+offset);}
  }
  b.addTris(key,positions,color);
}
// HF409の後付け転落防止幌。灯具やスカートではなく、頬外端の左右に独立した弾性板。
function cabGuards(b:GeoBatch) {
  const levels:readonly[number,number,number,number][]=[
    [1.224,1.192,.032,.039],[1.246,1.246,.065,.077],[1.284,1.365,.070,.093],
    [1.313,1.515,.064,.088],[1.326,1.616,.067,.084],[1.337,2.302,.075,.100],
    [1.323,2.436,.070,.096],[1.296,2.473,.023,.052],
  ];
  const mk=(sign:number,[x,y,w,d]:readonly[number,number,number,number],i:number) => {
    const a=i*Math.PI/4;
    return [sign*(x+w*Math.cos(a)),y,frontZ(x,y)-.074 + d*Math.sin(a)];
  };
  for(const sign of [-1,1]){
    for(let j=1;j<levels.length;j++){
      const a=levels[j-1], c=levels[j];
      for(let i=0;i<8;i++){
        const lo=mk(sign,a,i),hi=mk(sign,c,i),li=mk(sign,a,i+1),liu=mk(sign,c,i+1);
        const desired=sign>0;
        const face=desired?[...lo,...hi,...liu,...lo,...liu,...li]:[...lo,...liu,...hi,...lo,...li,...liu];
        const silver=j<4 && i>=4;
        b.addTris(silver?'apron':'trim',face,silver?(j===1?0x929d98:0xb6bdb6):i>3?0x3d4643:0x26302f);
      }
    }
    const z=frontZ(1.32,2.40);
    adder(b,'trim')(sign*1.273,2.398,z-.045,.115,.105,.188,0x36413f);
  }
}
function arm(b:GeoBatch,key:string,a:THREE.Vector3,d:THREE.Vector3, width:number,depth:number,color:number) {
  const dir=d.clone().sub(a), at=a.clone().addScaledVector(dir,.5);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
  b.add(key,P.box,new THREE.Matrix4().compose(at,q,new THREE.Vector3(width,dir.length(),depth)),color);
}
function cabHardware(b:GeoBatch,lead:boolean) {
  const add=adder(b), front=adder(b,'trim');
  for(const sg of [-1,1]) {
    const p:V2[]=[[.741,1.766],[.830,1.737],[1.119,1.758],[1.207,1.82],[1.229,1.925],
      [1.219,2.066],[1.180,2.12],[1.134,2.121],[.867,1.955],[.760,1.870],[.733,1.820]].map(([x,y])=>[sg*x,y]);
    const inner:V2[]=p.map(([x,y])=>[sg*.99+(x-sg*.99)*.93,1.91+(y-1.91)*.89]);
    pad(b,'trim',p,-.016,0x313737);
    pad(b,'trim',inner,-.023,0x151b1d);
    const red:V2[]=[[.799,1.889],[1.162,1.903],[1.184,1.963],[1.174,2.052],[1.15,2.074],[.918,1.953]].map(([x,y])=>[sg*x,y]);
    pad(b,lead?'lens':'tail',red,-.030,lead?0x583137:0xf1261d);
    for(let k=0;k<2;k++) {
      const x=sg*(k===0?.929:1.075),y=k===0?1.825:1.837,z=frontZ(x,y)-.038;
      b.add('trim',P.cyl,M(x,y,z,sg*-.15,.137,.034,.143,Math.PI/2),0x949894);
      b.add(lead?'lamp':'lens',P.cyl,M(x,y,z-.017,sg*-.15,.095,.020,.101,Math.PI/2),lead?(k===0?0xfbe4a3:0xfff9df):0x63717a);
    }
    const point=(x:number,y:number)=>new THREE.Vector3(sg*x,y,frontZ(sg*x,y)-.031);
    arm(b,'trim',point(.798,2.19),point(.542,2.766),.032,.027,0x272e2d);
    arm(b,'trim',point(.844,2.18),point(.579,2.778),.017,.020,0x4d5450);
    arm(b,'trim',point(.513,2.646),point(.617,2.949),.026,.020,0x151f1e);
    front(sg*.806,2.202,frontZ(sg*.806,2.202)-.021,.09,.062,.043,0x2c3332);
    front(sg*.293,1.344,frontZ(sg*.293,1.344)-.016,.056,.055,.043,0xa7afa9);
    front(sg*.304,2.36,frontZ(sg*.304,2.36)-.016,.026,.115,.027,0x808a83);
  }
  cabGuards(b);
  const z=-Z+.08;
  add(0,.89,z+.19,1.34,.51,.46,0x2a3030);
  add(0,.853,z-.12,.302,.244,.353,0x4b4a42);
  add(0,.892,z-.285,.329,.195,.114,0x686a62);
  add(0,.883,z-.345,.216,.119,.037,0x1a2222);
  add(.021,.901,z-.370,.113,.121,.047,0x909995);
  add(0,.579,z-.07,.378,.146,.221,0x7c8078,0.07);
  add(0,.605,z-.180,.238,.074,.043,0x5b635e);
  add(0,.616,z-.208,.168,.012,.019,0xb4bdad);
  add(0,.781,z+.06,.146,.41,.252,0x373e39);
  for(const sign of [-1,1]) {
    arm(b,'paint',new THREE.Vector3(sign*.125,.646,z+.045),new THREE.Vector3(sign*.444,.678,z+.103),.087,.083,0x575c53);
    arm(b,'paint',new THREE.Vector3(sign*.444,.678,z+.103),new THREE.Vector3(sign*.635,.746,z+.103),.069,.080,0x535951);
    add(sign*.492,.870,z+.041,.116,.157,.108,0x57625e);
    for(let j=0;j<3;j++)add(sign*.492,.828+j*.036,z-.018,.064,.013,.015,0x272f2e);
  }
}

function skirt(b:GeoBatch) {
  // 左右の張り出し・下の橋を、中央を埋めないU字の絞り外板にする。
  const zAt=(x:number,y:number) => -Z+.044+.123*ramp(.63,1.30,Math.abs(x))+.093*(1-ramp(.46,.98,y));
  for(const side of [-1,1]) {
    const rows=[[.62,1.326,1.037],[.617,1.307,.979],[.612,1.280,.858],[.602,1.242,.690],
      [.590,1.137,.525],[.57,1.024,.464]];
    const front:number[]=[],rear:number[]=[],inside:number[]=[];
    const push=(l:number[],points:number[][],reverse:boolean)=>{
      for(const i of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3]) l.push(...points[i]);
    };
    for(let i=1;i<rows.length;i++) {
      const [li,lo,ly]=rows[i-1], [ri,ro,ry]=rows[i];
      const a=[side*li,ly,zAt(li,ly)], c=[side*ri,ry,zAt(ri,ry)];
      const u=[side*lo,ly,zAt(lo,ly)], v=[side*ro,ry,zAt(ro,ry)];
      push(front,[a,u,v,c],side===-1);
      push(rear,[u,[side*(lo+.012),ly,zAt(lo,ly)+.41],[side*(ro+.012),ry,zAt(ro,ry)+.46],v],side===-1);
      push(inside,[a,c,[side*ri,ry,c[2]+.23],[side*li,ly,a[2]+.23]],side===-1);
    }
    b.addTris('apron',front,0xaeb6b0);
    b.addTris('apron',rear,0x9ca29c);
    b.addTris('paint',inside,0x6f756f);
    const a=adder(b,'apron');
    a(side*.832,.835,zAt(.832,.835)-.002,.320,.309,.019,0x9ba6a0,0,side*.021);
    a(side*.838,.831,zAt(.838,.831)-.013,.295,.284,.016,0xacb4ac,0,side*.021);
    for(const y of [.724,.942]) a(side*.94,y,zAt(.94,y)-.026,.038,.024,.015,0x535c56);
    const at=-Z+.424;
    a(side*1.313,.801,at,.029,.354,.557,0x9fa6a0);
    a(side*1.332,.801,at,.014,.127,.175,0x333c38);
    a(side*1.337,.834,at,.020,.031,.202,0xa6aea9);
  }
  const a=adder(b,'apron');
  a(0,.477,zAt(0,.477)+.027,1.177,.054,.139,0xa2aaa3);
  a(0,.511,zAt(0,.51)+.095,1.177,.028,.179,0x777f78);
}

function roof(b:GeoBatch,pan:boolean,cab:boolean,panAt:number) {
  const a=adder(b), shell=adder(b,'apron');
  for(const z of [-3.45,3.45]) {
    const sections=[
      [-1.52,.72,.020,.088],[-1.33,.816,.025,.204],[-1.08,.85,.026,.244],
      [1.08,.85,.026,.244],[1.33,.816,.025,.204],[1.52,.72,.020,.088],
    ];
    const points=(x:number,y:number,l:number) => [x,H+y,z+l];
    const quads:number[]=[];
    for(let i=1;i<sections.length;i++){
      const [p,w,k,h]=sections[i-1],[q,v,l,g]=sections[i];
      const left=[points(-w,k,p),points(-w*.90,h*.72,p),points(-w*.69,h,p),points(0,h+.015,p)];
      const next=[points(-v,l,q),points(-v*.90,g*.72,q),points(-v*.69,g,q),points(0,g+.015,q)];
      for(const x of [left,next])x.push(...x.slice(0,-1).reverse().map(vec=>[-vec[0],vec[1],vec[2]]));
      for(let j=1;j<left.length;j++)quads.push(...left[j-1],...next[j-1],...left[j],...left[j],...next[j-1],...next[j]);
      if(i===1 || i===sections.length-1) {
        const end=i===1?left:next;
        for(let j=1;j<end.length;j++){
          const p=end[j-1],q=end[j],base=[0,H+.006,p[2]];
          quads.push(...(i===1?[...base,...p,...q]:[...base,...q,...p]));
        }
      }
    }
    b.addTris('apron',quads,0xc1c9c4);
    // 5018・5017の側面写真では側板下端に取付縁があり、空は透けない。
    // https://mawasya-tetudo.main.jp/keishiki-ec1-n-w225kei.html
    // 上側のWAU708形状には触れず、取付縁だけ車体のアーチに重ねる。
    const foot:number[]=[];
    const quad=(a:number[],b:number[],c:number[],d:number[])=>foot.push(...a,...b,...c,...a,...c,...d);
    for(let i=1;i<sections.length;i++){
      const [p,w,k]=sections[i-1],[q,v,l]=sections[i];
      for(const side of [-1,1]){
        const a=points(side*w,-.14,p),b=points(side*v,-.14,q);
        const c=points(side*v,l,q),d=points(side*w,k,p);
        if(side<0)quad(a,b,c,d);else quad(d,c,b,a);
      }
    }
    for(const end of [-1,1]){
      const [p,w,k]=sections[end<0?0:sections.length-1];
      const a=points(-w,-.14,p),b=points(w,-.14,p),c=points(w,k,p),d=points(-w,k,p);
      if(end>0)quad(a,b,c,d);else quad(d,c,b,a);
    }
    b.addTris('apron',foot,0xa1aaa6);
    for(const side of [-1,1]) {
      for(const end of [-.83,.83]){
        shell(side*.813,H+.115,z+end,.025,.069,.494,0x5e6962);
        for(let k=-3;k<=3;k++) shell(side*.827,H+.121,z+end+k*.066,.012,.050,.013,0xb5bcb0);
      }
    }
    for(const dz of [-.60,.63]){
      a(0,H+.260,z+dz,1.057,.012,.334,0x6e7a73);
      for(let j=-4;j<=4;j++)a(0,H+.268,z+dz+j*.036,1.042,.010,.010,0xb2bbb4);
    }
  }
  if(cab){
    a(.086,H+.064,-Z+.734,.060,.140,.102,0xaeb7af);
    a(-.089,H+.057,-Z+1.054,.190,.034,.212,0x7b867e);
  }
  if(pan) {
    a(0,H+.052,panAt,1.61,.092,1.85,0xa1aaa4);
    addSingleArm(b,panAt,H+.046);
    for(let i=0;i<3;i++)a(-.586,H+.18,panAt-.65+i*.147,.207,.025,.10,0x79776a);
  }
}

function sideDetails(vehicles: readonly string[], destination:string) {
  const [c,g]=cv(512,256);
  g.clearRect(0,0,512,256);
  g.font='bold 48px Arial';g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#1671ae';g.fillText('JR',65,48);
  g.fillStyle='#acc9e8';g.fillRect(142,45,105,29);
  g.font='bold 19px sans-serif';g.fillStyle='#14304d';g.fillText('S 関空快速',195,59);
  g.fillStyle='#edaa52';g.fillText(destination,337,59);
  g.font='24px "Noto Sans JP",sans-serif';
  vehicles.forEach((v,i)=>{
    g.fillStyle='#82938f';g.fillRect(156,100+i*35,214,26);
    g.fillStyle='#e0e8dd';g.fillText(v,260,113+i*35);
  });
  const mat=new THREE.MeshBasicMaterial({map:canvasTexture(c,true),transparent:true,alphaTest:.12,depthWrite:false,toneMapped:true});
  return (car:number,cab:boolean,b:GeoBatch)=>{
    for(const sign of [-1,1]){
      const uv = (x0:number,y0:number,x1:number,y1:number)=>[x0/512,1-y1/256,x1/512,1-y0/256];
      const put=(z:number,y:number,w:number,h:number,offset:number,r:number[]) => {
        b.add('labels',P.plane,M(sign*offset,y,z,sign*Math.PI/2,w,h,1),0xffffff,r);
      };
      if(cab)put(-Z+2.49,2.812,.441,.263,1.485,uv(12,16,118,80));
      put(3.54,3.181,.259,.118,1.453,uv(142,44,247,76));
      put(4.024,3.181,.444,.118,1.453,uv(250,39,424,75));
      put(-2.09,1.296,.743,.074,1.438,uv(155,99+car*35,371,128+car*35));
    }
    return mat;
  };
}

/** 方向・編成長・開扉APIは既存の空港線AIと同じ。 */
export function createJr225(toKix: boolean,destination: string,renderer: THREE.WebGLRenderer) {
  const group=new THREE.Group(), cars:TrainCar[]=[];
  group.name='oncoming-jr-rapid';
  const geo=exterior(), materials=new Map<string,THREE.MeshStandardMaterial>();
  const env=envMap(renderer), small=mobileDisplay();
  const sheet=(id:string,paint:()=>SheetMaps)=>{
    if(!materials.has(id)){
      const m=paint();
      const mat=new THREE.MeshStandardMaterial({map:m.map,metalnessMap:m.rm,roughnessMap:m.rm,
        roughness:1,metalness:1,envMap:env,envMapIntensity:.60,emissive:0xffebd2,emissiveIntensity:.16,emissiveMap:m.emissive});
      if(m.passengerDoors)mat.userData.passengerDoors=m.passengerDoors;
      materials.set(id,mat);
    }
    return materials.get(id)!;
  };
  const hardware={
    paint:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,metalness:.26}),
    trim:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.37,envMap:env,envMapIntensity:.36}),
    apron:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.32,envMap:env,envMapIntensity:.49}),
    lamp:new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    tail:new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    lens:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.28}),
  };
  const labels=sideDetails(['クモハ224-5009','モハ225-5009','モハ224-5009','クモハ225-5009'],destination);
  for(let i=0;i<4;i++){
    const no=toKix?i+1:4-i, cab=i===0||i===3, flip=cab?i===3:!toKix;
    const hasPan=no===2||no===4, toilet=no===1;
    const object=new THREE.Group(), body=new THREE.Group();
    object.name='jr225-'+no;
    if(flip)body.rotation.y=Math.PI;
    const createSide=(open:boolean)=>sheet(`side-${cab}-${toilet}-${open}`,()=>paint225Side(cab,toilet,open));
    const closed=createSide(false);
    const shell=new THREE.Mesh(cab?geo.side:geo.mid,[closed,closed]);
    shell.name='train-shell';body.add(shell);
    if(cab) {
      const face=new THREE.Mesh(geo.face,sheet('front',()=>paintCab(destination)));
      face.name='jr225-face';body.add(face);
    }
    const b=new GeoBatch(new Set(['labels']),true);
    addUnderfloor(b,LB,cab?'head':hasPan?'pan':'mid',{support:'jr-bolsterless',frame:0x414644,equip:0x626765,bogie:0x444845,frontCut:1.45,equipmentDetail:!small});
    addEndWall(b,Z,half,H,W,0xacb3af);
    if(!cab)addEndWall(b,-Z,half,H,W,0xacb3af);
    else {skirt(b);cabHardware(b,i===0);}
    roof(b,hasPan,cab,hasPan&&cab?6.58:-6.99);
    const labelMat=labels(no-1,cab,b);
    b.build({...hardware,labels:labelMat},body);
    object.add(body);group.add(object);
    cars.push({object,length:JR_CAR_LENGTH,setDoors:animatePassengerDoors(shell,closed,()=>createSide(true),flip)});
  }
  addIntercarGangways(cars.map(c=>({...c,family:'jr225'})));
  for (const c of cars) registerSceneryCar(c.object);
  return {cars,group,lights(night:number){
    for(const mat of materials.values()){
      mat.emissiveIntensity=.15+.68*night;
      mat.envMapIntensity=.56-.37*night;
    }
  }};
}
