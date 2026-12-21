// 8300系。前面の曲率・幌座・床下の寸法は公開写真を基にした近似。
// 車体長、台車間隔、扉の開口位置は既存の運転・乗降シミュレーションを優先。
import * as THREE from 'three';
import { GeoBatch, M, P, basePart } from '../batch';
import { adder, addEndWall, addSingleArm, addUnderfloor, type CarKind, type CarParts } from './common';
import { body8300, SECTION_8300 as SECTION, setback8300 } from './c8300-shell';
import { CREW_8300, DOORS_8300, MARKER_8300 } from './c8300-sheets';

const TOP=3.84, HW=1.45;
const BLACK=0x181d20, ALLOY=0x969c9d, SILVER=0xc9cfd0;
const turn = Math.PI/2;

function bend(g:THREE.BufferGeometry) {
  const p=g.getAttribute('position');
  for(let i=0;i<p.count;i++) p.setZ(i,p.getZ(i)+setback8300(p.getX(i),p.getY(i)));
  g.computeVertexNormals();
  return g;
}

function led8300(side:number,z:number) {
  const g=new THREE.PlaneGeometry(.566,.215,8,2).rotateY(Math.PI).translate(side*.86,3.407,z-.012);
  return bend(g);
}

/** 正面向きの角丸枠。断面の幅・出を変えて、ゴムと金属の段差を作る。 */
function bezel(b:GeoBatch, cx:number, cy:number, z:number, width:number, height:number, r:number, inner:number, step:number, color:number) {
  const ring=(d:number,dz:number) => {
    const points:number[][]=[];
    for(let j=0;j<4;j++) {
      const x=cx+(j<2?1:-1)*(width/2-r), y=cy+(j===0||j===3?1:-1)*(height/2-r);
      for(let i=0;i<=4;i++) {
        const a=turn*(1-j-i/4);
        const xx=x+Math.cos(a)*(r-d), yy=y+Math.sin(a)*(r-d);
        points.push([xx,yy,z+dz+setback8300(xx,yy)]);
      }
    }
    return points;
  };
  const a=ring(0,0), c=ring(inner,step), points:number[]=[];
  for(let i=0;i<a.length;i++) {
    const j=(i+1)%a.length;
    points.push(...a[i],...a[j],...c[i],...c[i],...a[j],...c[j]);
  }
  b.addTris('paint',points,color);
}

function handrail(b:GeoBatch,start:number[],end:number[],diameter:number,color:number) {
  const a=new THREE.Vector3().fromArray(start), d=new THREE.Vector3().fromArray(end).sub(a);
  const m=new THREE.Matrix4().compose(a.addScaledVector(d,.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize()),new THREE.Vector3(diameter,d.length(),diameter));
  b.add('paint',P.cyl6,m,color);
}

function front8300(b:GeoBatch,z:number) {
  const add=adder(b), head=new GeoBatch(), glows:THREE.Vector3[]=[];
  const marks={} as NonNullable<CarParts['marks']>;
  const at=(x:number,y:number,offset:number)=>z+setback8300(x,y)-offset;
  const plate=(x:number,y:number,w:number,h:number,d:number,depth:number,col:number)=> {
    const yaw=-Math.atan(.374*Math.sign(x)*Math.max(0,Math.abs(x)-.442));
    add(x,y,at(x,y,depth),w,h,d,col,0,yaw);
  };
  // 貫通扉の周囲。取付枠、ゴム、機械加工した前縁、内側の面の順。
  bezel(b,0,2.247,z-.004,.938,2.188,.118,.025,-.053,0x838a8f);
  bezel(b,0,2.247,z-.057,.888,2.138,.093,.026,-.011,0xd3d7d6);
  bezel(b,0,2.247,z-.068,.836,2.086,.067,.016,.034,0x52585b);
  bezel(b,0,2.247,z-.034,.804,2.054,.051,.021,.027,0x242627);
  bezel(b,0,2.56,z-.004,.555,.978,.022,.012,-.01,0x787f7f);
  bezel(b,0,3.542,z-.04,.70,.255,.039,.014,-.009,0x34393c);
  add(0,1.184,z+.034,.801,.045,.256,0x3d4144);
  add(0,1.217,z+.019,.756,.021,.25,0xc9c9c5);
  add(0,1.178,z-.094,.752,.017,.013,0x99978f);
  for (const x of [-.28,-.186,-.09,0,.09,.186,.28]) add(x,1.228,z-.08,.018,.006,.034,0x686764);
  for(const y of [1.47,2.24,2.95]) {
    add(-.352,y,z-.013,.032,.071,.021,ALLOY);
    add(-.352,y-.011,z-.023,.016,.024,.009,0x505354);
  }
  for(const sign of [1,-1]) {
    const x=(a:number)=>sign*a;
    // フロントガラスのゴム縁、下の水切り、平行リンクのワイパー
    bezel(b,x(.864),2.727,z-.003,.724,1.044,.033,.016,-.013,BLACK);
    bezel(b,x(.864),2.727,z-.016,.692,1.012,.017,.01,.008,0x4e5557);
    plate(x(.861),2.207,.72,.02,.022,.013,0x61696d);
    plate(x(.726),2.076,.204,.025,.033,.048,SILVER);
    for(const a of [.64,.809]) plate(x(a),2.071,.022,.038,.044,.029,0x5b6264);
    const rod=(x0:number,y0:number,x1:number,y1:number,dep:number,d:number,col:number)=>
      handrail(b,[x(x0),y0,at(x(x0),y0,dep)],[x(x1),y1,at(x(x1),y1,dep)],d,col);
    for(const x0 of [.876,.931]) {
      plate(x(x0),2.085,.039,.027,.043,.032,0x4e575b);
      rod(x0,2.085,x0-.232,2.511,.066,.017,0x22282d);
    }
    rod(.522,2.789,.819,2.263,.058,.027,BLACK);
    rod(.54,2.765,.812,2.274,.076,.008,0x626566);
    rod(.65,2.46,.744,2.383,.075,.016,0x4e5559);
    // LED前照灯の反射鏡・レンズと薄い庇
    const xh=x(.236), yh=3.541, zh=at(xh,yh,.038);
    for (const [diam,dep,col] of [[.153,0,0x0e151b],[.132,.009,0x7e8687],[.116,.018,0x3c4548]]) {
      b.add('paint',P.cyl,M(xh,yh,zh-dep,0,diam,.014,diam,turn),col);
    }
    head.add('l',P.cyl,M(xh,yh,zh-.03,0,.091,.016,.091,turn),0xfffffa);
    glows.push(new THREE.Vector3(xh,yh,zh-.14));
    plate(x(.134),3.54,.045,.035,.015,.044,0x697379);
    // 1つの灯具を尾灯と共用する。普通は片側のみ点灯、消灯時もセルの間の黒を残す。
    const m=MARKER_8300;
    bezel(b,x(m.x),m.y,z-.007,.425,.161,.079,.017,-.014,0x2b2d34);
    bezel(b,x(m.x),m.y,z-.021,.391,.127,.062,.015,.01,0x0c0f12);
    const dots=new GeoBatch();
    for(let j=-2;j<=2;j++) for(let k=-8;k<=8;k++) {
      if(Math.abs(k)===8 && Math.abs(j)===2) continue;
      const dx=x(m.x+k*(m.width-.034)/16), dy=m.y+j*(m.height-.02)/4;
      dots.add('l',P.plane,M(dx,dy,at(dx,dy,.022),Math.PI,.0175,.018,1),j===0?0xffed95:Math.abs(j)===1?0xffb72a:0xff880f);
    }
    marks[sign===1?'l':'r']=dots.geometry('l')!;
  }
  plate(1.19,1.999,.034,.184,.04,.05,ALLOY);
  plate(1.221,1.927,.093,.032,.05,.046,SILVER);
  return {
    led:led8300(1,z),led2:led8300(-1,z), head:head.geometry('l')!, marks, glows,
  };
}

/** スカートを裾に合わせて絞り、後ろの構造が透けないよう連結器の奥に受梁を置く。 */
function skirt8300(b:GeoBatch,z:number) {
  const add=adder(b);
  for(const sign of [-1,1]) {
    add(sign*.73,.72,z+.586,.11,.59,.42,0x212930);
    add(sign*.473,.74,z+.44,.182,.62,.221,0x292b2e);
    add(sign*.449,.76,z+.278,.105,.501,.115,0x505659);
    add(sign*.441,.969,z+.166,.175,.061,.182,0x635e53);
    const x=sign*.486;
    const hose=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(x,.97,z+.114), new THREE.Vector3(x*1.20,.879,z+.033),
      new THREE.Vector3(x*1.14,.572,z+.067), new THREE.Vector3(x*.85,.509,z+.19),
      new THREE.Vector3(x*.80,.794,z+.246),
    ]),10,.03,5,false);
    b.add('paint',basePart(hose),M(0,0,0),0x24292c); hose.dispose();
    add(sign*.464,.907,z+.085,.082,.059,.113,0xa39b83);
  }
  add(0,.767,z+.59,1.74,.65,.41,0x161b1d);
  add(0,.405,z+.387,1.52,.073,.102,0xc3c5c5);
  add(0,.452,z+.386,1.43,.025,.11,0x2a2e30);
  add(0,.857,z+.158,.36,.283,.539,0x33383b);
  add(0,.866,z-.124,.381,.272,.072,0x534f4b);
  add(0,.885,z-.161,.219,.193,.053,0x6f7371);
  add(0,.887,z-.193,.128,.101,.027,0x171b1e);
  add(-.091,.889,z-.202,.067,.155,.091,0x52575a,0,-.17);
  for(const x of [-.155,.155]) for(const y of [.784,.957]) b.add('paint',P.cyl6,M(x,y,z-.169,0,.039,.036,.039,turn),0x908b80);
  for(const x of [-.19,.19]) add(x,.692,z+.063,.026,.19,.072,0x696662);
  b.add('paint',P.cyl,M(0,.595,z+.071,0,.163,.47,.163,0,turn),0x454c4f);
  for(const x of [-.239,.239]) b.add('paint',P.cyl,M(x,.595,z+.071,0,.173,.032,.173,0,turn),0x282c30);
}

function trim8300(b:GeoBatch,L:number,head:boolean) {
  const add=adder(b), h=L/2;
  for(const sign of [-1,1]) {
    for (const z of [...DOORS_8300(head),...(head?[-h+CREW_8300]:[])]) {
      const crew=z< -8, w=crew?.32:.65;
      add(sign*1.394,1.141,z,.096,.034,2*w+.042,0xbcb9b4);
      add(sign*1.456,3.092,z,.045,.026,2*w+.095,0x7b807e);
      for(const d of [-w,w]) add(sign*1.453,2.296,z+d,.012,1.50,.021,0xa7a8a3);
      if (crew) {
        for(const offset of [-.245,.251]) {
          add(sign*1.482,1.80,z+offset,.028,.286,.021,SILVER);
          for(const y of [1.657,1.943]) add(sign*1.465,y,z+offset,.075,.028,.042,0x878987);
        }
      }
    }
    add(sign*1.306,1.005,.43,.053,.062,L-.96,0x24262a);
    for(const bz of [-h+2.6,h-2.6]) {
      add(sign*.968,.627,bz,.137,.127,2.422,0x363635);
      for(const dz of [-1.05,1.05]) {
        const z=bz+dz;
        b.add('paint',P.cyl,M(sign*.705,.43,z,0,.69,.055,.69,0,turn),0x222322);
        b.add('paint',P.cyl,M(sign*.737,.43,z,0,.535,.03,.535,0,turn),0x343230);
        b.add('paint',P.cyl,M(sign*.974,.428,z,0,.221,.057,.221,0,turn),0x58534c);
        b.add('paint',P.cyl6,M(sign*1.012,.428,z,0,.11,.018,.11,0,turn),0x332f2b);
        for(const d of [-.19,.19]) add(sign*.967,.537,z+d,.075,.24,.061,0x454442);
      }
      for(const y of [.728,.788,.848]) add(sign*.996,y,bz,.146,.031,.371,0x434140);
    }
  }
}

export function build8300(kind:CarKind,L:number,panZ:readonly number[]):CarParts {
  const head=kind==='head', b=new GeoBatch(), add=adder(b), h=L/2;
  const body=body8300(L,head,b);
  const cab=head?front8300(b,-h):{glows:[]};
  addEndWall(b,h,SECTION,TOP,HW,0xb9bec4);
  if(head) skirt8300(b,-h); else addEndWall(b,-h,SECTION,TOP,HW,0xb9bec4);
  addUnderfloor(b,L,kind,{support:'bolsterless',frame:0x272622,equip:0x2c2a27,bogie:0x232324,equipmentDetail:true,frontCut:head?.81:0});
  trim8300(b,L,head);
  for(const z of [-4.2,4.2]) {
    if(panZ.some(p=>Math.abs(p-z)<2.25)) continue;
    add(0,TOP+.098,z,1.77,.218,2.745,0xa5a9a8);
    add(0,TOP+.223,z,1.68,.05,2.621,0xbfbfbc);
    for(const dz of [-.69,.69]) {
      b.add('paint',P.cyl,M(0,TOP+.254,z+dz,0,.82,.018,.82),0x656d6d);
      for(const side of [-1,1]) {
        add(side*.888,TOP+.11,z+dz,.019,.13,.94,0x4d5252);
        add(side*.901,TOP+.112,z+dz,.011,.018,.94,0x929594);
      }
    }
  }
  add(0,TOP+.038,0,.4,.066,L-2,0x868b8a);
  if(head) {
    add(0,TOP+.04,-h+.67,.34,.086,.29,ALLOY);
    add(0,TOP+.145,-h+.682,.052,.17,.165,0x767a79);
  }
  for(const z of panZ) addSingleArm(b,z,TOP-.02);
  return {...body,paint:b.geometry('paint')!,...cab};
}

let shadowGeometry: THREE.BufferGeometry | undefined;
let shadowMaterial: THREE.MeshBasicMaterial | undefined;

/** 曇天でも車体の下では空が遮られる。レール直上に濃淡を頂点補間する薄い面を置く。
 * 4両で4描画を加えるだけで済み、スマホでも影用の追加カメラやテクスチャは不要。
 */
export function undercarShadow8300() {
  if (!shadowGeometry) {
    const columns = [-1.96,-1.65,-1.4,-1.14,-.81,-.6,0,.6,.81,1.14,1.4,1.65,1.96];
    const rows = [-10.05,-9.75,-9.42,-8.35,-8.14,-7.18,-6.14,-5.95,-4.1,0,4.1,5.95,6.14,7.18,8.14,8.35,9.42,9.75,10.05];
    const coordinates:number[]=[], colors:number[]=[], indices:number[]=[];
    const stride=columns.length;
    for(let j=0;j<rows.length;j++) for(let i=0;i<stride;i++) {
      const x=columns[i], z=rows[j];
      const side=1-THREE.MathUtils.smoothstep(Math.abs(x),.7,1.96);
      const end=1-THREE.MathUtils.smoothstep(Math.abs(z),9.16,10.05);
      const axle=Math.exp(-((Math.abs(Math.abs(z)-7.15)-1.05)**2)/.17);
      coordinates.push(x,.008,z);
      colors.push(1,1,1,side*end*(.70+axle*.23));
      if(i && j) {
        const a=(j-1)*stride+i-1, b=a+stride;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
    shadowGeometry=new THREE.BufferGeometry();
    shadowGeometry.setAttribute('position',new THREE.Float32BufferAttribute(coordinates,3));
    shadowGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
    shadowGeometry.setIndex(indices);
    shadowMaterial=new THREE.MeshBasicMaterial({color:0x0f0e0d,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
  }
  const shadow=new THREE.Mesh(shadowGeometry,shadowMaterial);
  shadow.name='8300-underfloor-shadow';
  shadow.userData.noShadow=true;
  shadow.renderOrder=-1;
  return shadow;
}
