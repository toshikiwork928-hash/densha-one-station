// Shape reference: KuHa 1505, low and slightly oblique at track level.
// The black band is an original offset curve; no photo-derived texture.
import { fascia1000Outline } from './modern-continuous-shell';
import * as T from 'three';
import { M,P,basePart,type GeoBatch } from '../batch';
import type { Sheet, V2 } from './common';

export function paint1000Fascia(s:Sheet) {
  for(const side of [-1,1]){
    const q=(margin:number,inner:number,y:number)=>fascia1000Outline(margin,inner,y).map(([x,v]):V2=>[side*x,v]);
    s.poly(q(.048,.443,1.945),'#606c71',.34,.29);
    s.poly(q(.063,.462,1.965),'#141c22',.40,.12);
    const pane=q(.080,.479,1.986);
    for(const ctx of [s.c,s.r,s.e]){
      ctx.save();ctx.beginPath();pane.forEach(([x,y],i)=>i?ctx.lineTo(s.X(x),s.Y(y)):ctx.moveTo(s.X(x),s.Y(y)));ctx.closePath();ctx.clip();
    }
    s.cabGlass(side*.473,side*1.39,1.986,3.84,'',0,['#182830','#17232b']);
    s.rect(side*.47,side*1.40,3.288,3.84,'rgba(5,11,16,.65)',.35,.049);
    s.rect(side*.47,side*1.40,3.240,3.255,'rgba(90,110,119,.24)',.32,.25);
    for(const ctx of [s.c,s.r,s.e])ctx.restore();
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
