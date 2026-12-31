// 下端の黒帯はモハ1006も参照。上部の方向幕は1502号・1001号と照合。
// https://www.nankai.co.jp/traffic/museum/muse/ji0003.html
import { ROOF_1000 } from './c1000-layout';
import { fascia1000Outline } from './modern-continuous-shell';
import * as T from 'three';
import { M,P,basePart,type GeoBatch } from '../batch';
import type { Sheet, V2 } from './common';

const bottomMask = 1.88; // 青帯の上辺
const clearBottom = 2.025;
const outline = (side: number, margin: number, inner: number, y: number) =>
  fascia1000Outline(margin, inner, y).map(([x,v]):V2=>[side*x,v]);

/** 左右の曲面風防の透明域。描画内容とクリップを分離し、下端マスクには車内を描かない。 */
export function clip1000Pane(s: Sheet, side: number, ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  outline(side,.117,.478,clearBottom).forEach(([x,y],i)=>
    i ? ctx.lineTo(s.X(x),s.Y(y)) : ctx.moveTo(s.X(x),s.Y(y)));
  ctx.closePath();
  ctx.clip();
}
export function paint1000Fascia(s:Sheet) {
  for(const side of [-1,1]){
    // 薄いシールだけ縁に残し、内側のガラスを外肩まで通す。
    s.poly(outline(side,.099,.454,bottomMask),'#606c71',.34,.29);
    s.poly(outline(side,.110,.466,bottomMask),'#131b20',.49,.06);
    for(const ctx of [s.c,s.r,s.e]) { ctx.save(); clip1000Pane(s,side,ctx); }
    s.cabGlass(side*.45,side*1.43,clearBottom,ROOF_1000,'',0,['#344a52','#263c43']);
    for(const ctx of [s.c,s.r,s.e]) ctx.restore();
  }
}

/** 風防内の表示器。窓上部だけ塗装用の強いクリア反射を外す。
 * 粗さ・金属度の未使用のRをクリアのマスクに使い、他の面は等倍で保つ。 */
export function paint1000HeadSignGlass(s:Sheet) {
  s.r.save();
  s.r.globalCompositeOperation='lighter';
  s.r.fillStyle='#f00';
  s.r.fillRect(0,0,s.W,s.H);
  s.r.restore();
  for(const side of [-1,1]){
    for(const ctx of [s.c,s.r]) { ctx.save(); clip1000Pane(s,side,ctx); }
    s.rect(side*.45,side*1.43,3.18,ROOF_1000,'#111b22',.75,.68);
    for(const ctx of [s.c,s.r]) ctx.restore();
  }
}

export function paint1000LampWells(s:Sheet, center:number){
  for(const side of [-1,1]){
    const x=side*center;
    s.rect(x-.286,x+.286,1.460,1.728,'#264067',.32,.14,.063);
    s.rect(x-.258,x+.258,1.488,1.702,'#171f2a',.27,.13,.058);
    s.rect(x-.236,x+.236,1.507,1.684,'#2f373a',.38,.24,.046);
  }
}

/** Approximate the visible underframe of 1505: dark coupler pocket, subframe,
 * a horizontal reservoir and the fore-and-aft hoses. Preserve the grey skirts. */
const hoses1000 = [-1,1].map(side=>{
  const path=new T.CatmullRomCurve3([
    new T.Vector3(side*.739,.932,.177),new T.Vector3(side*.741,.797,.183),
    new T.Vector3(side*.726,.679,.213),new T.Vector3(side*.681,.593,.246),
    new T.Vector3(side*.583,.574,.281),
  ]);
  const mesh=new T.TubeGeometry(path,9,.019,7,false), part=basePart(mesh);
  mesh.dispose(); return part;
});
export function add1000PilotEquipment(b:GeoBatch,zf:number) {
  const z=zf;
  const box=(x:number,y:number,zz:number,w:number,h:number,d:number,c:number,rx=0,rz=0)=>
    b.add('paint',P.box,M(x,y,z+zz,0,w,h,d,rx,rz),c);
  const steel=0x434b4c, shadow=0x252a2b, heavy=0x303638;
  // The black rear of the pocket is inside the model. Do not close the front with a bright panel.
  box(0,.800,.395,1.752,.455,.19,shadow);
  box(0,.940,.231,1.51,.092,.29,heavy);
  box(0,.563,.482,1.46,.105,.23,0x282d2c);
  for(const s of [-1,1]){
    box(s*.51,.720,.193,.135,.377,.29,heavy);
    box(s*.50,.753,.069,.047,.218,.061,steel);
    box(s*.42,.678,.105,.028,.209,.032,0x272b2b,0,s*.25);
    box(s*.33,.596,.115,.187,.027,.034,0x303534,0,s*.12);
    b.add('paint',P.cyl6,M(s*.591,.913,z+.154,0,.080,.105,.080,Math.PI/2),0x565d57);
  }
  for(const hose of hoses1000)b.add('paint',hose,M(0,0,z),0x353b3b);
  // A horizontal tank sits BEHIND the coupling, unlike the previous pale crossbar at the front lip.
  b.add('paint',P.cyl,M(.015,.599,z+.262,0,.201,.578,.201,0,Math.PI*.5),0x485051);
  for(const x of [-.260,.291])
    b.add('paint',P.cyl,M(x,.599,z+.262,0,.206,.028,.206,0,Math.PI*.5),0x3b4244);
  box(0,.806,.078,.291,.280,.412,0x45494a);
  box(0,.787,-.186,.359,.245,.178,0x4c5251);
  box(.017,.804,-.276,.176,.125,.019,0x232929);
  box(-.097,.759,-.268,.092,.058,.031,0x5e6562);
}
