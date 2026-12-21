// The headlamp housing across the centre of the roof is common to the old
// Nankai steel and Koya stainless stock; the folded bridge and pressed flutes
// below are specific to the stainless car. All artwork is procedural.
import * as T from 'three';
import {basePart,GeoBatch,M,P} from '../batch';
import {curve6300Z,HEADLAMP_Y_7100} from './c7100-cab';
import type {CarParts} from './common';
import {classicNoseSurfaceAt} from './classic-shell';

export const CLASSIC_LAMP_X=.326;
function panel(w:number,h:number,r:number,depth:number) {
  const s=new T.Shape(),x=w/2,y=h/2;
  s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
  s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
  s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth,curveSegments:5,bevelEnabled:false});
  const out=basePart(g);g.dispose();return out;
}
const mask=panel(.870,.253,.108,.033);
const bridge=new T.Shape();
bridge.moveTo(-.37,-.145);bridge.lineTo(.37,-.145);bridge.lineTo(.37,-.032);
bridge.lineTo(.210,.171);bridge.quadraticCurveTo(.201,.18,.187,.18);
bridge.lineTo(-.187,.18);bridge.quadraticCurveTo(-.201,.18,-.210,.171);
bridge.lineTo(-.37,-.032);bridge.closePath();
const folded=basePart(new T.ExtrudeGeometry(bridge,{depth:.033,bevelEnabled:true,bevelSegments:1,bevelSize:.008,bevelThickness:.008,curveSegments:2}));
export function addClassicFrontContour(b:GeoBatch,p:CarParts,zf:number,ss:boolean) {
  // The stock builder supplies two independently switched lenses and two glows.
  // Relocate their original vertices together, so rear/off states stay correct.
  const lens=p.head?.getAttribute('position');
  if(lens && p.head){
    for(let i=0;i<lens.count;i++)lens.setXYZ(i,lens.getX(i)+Math.sign(lens.getX(i))*(CLASSIC_LAMP_X-.20),lens.getY(i),lens.getZ(i)-.039);
    lens.needsUpdate=true;p.head.computeBoundingBox();p.head.computeBoundingSphere();
  }
  for(const glow of p.glows)glow.x=Math.sign(glow.x)*CLASSIC_LAMP_X;
  // Both 7100 liveries retain the selected d779 light cluster unchanged.
  const lampY=ss?3.62:HEADLAMP_Y_7100;
  b.add('paint',mask,M(0,lampY,zf-.124),ss?0x545959:0xaeb3b1);
  // 7130前面の実写では中央の蓋は平滑。ステンレス側の既存灯具は維持。
  if(ss) for(let i=-3;i<=3;i++) {
    const y=lampY+i*.026;
    b.add('paint',P.box,M(0,y,zf-.129,0,.409,.012,.016,-.1),0xb6b7af);
  }
  if(ss) for(const s of [-1,1]){
    b.add('paint',P.box,M(s*.205,lampY,zf-.129,0,.010,.169,.012),0x686d67);
  }
  if(!ss)return;
  // The 6300 source has a separate rectangular blade on either front pane,
  // but the blade stops in mid-air. Move only those two solids, not the body,
  // then attach the parked linkage below the glass (6301 at Namba).
  const pos=p.paint.getAttribute('position'),norm=p.paint.getAttribute('normal');
  const point=new T.Vector3(),normal=new T.Vector3();
  for(const side of [-1,1]){
    const old=M(side*.93,2.5,zf-.035,0,.5,.025,.025,0,side*.5).clone().invert();
    const z=curve6300Z(side*.86,2.5,zf);
    const next=M(side*.86,2.525,z-.059,-side*.114,.685,.020,.020,0,Math.PI/2+side*.30).clone();
    const m=next.multiply(old),nm=new T.Matrix3().getNormalMatrix(m);
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i);
      if(Math.abs(point.x-side*.93)>.254 || Math.abs(point.y-2.5)>.143 || Math.abs(point.z-zf+.035)>.016)continue;
      point.applyMatrix4(m);pos.setXYZ(i,point.x,point.y,point.z);
      normal.fromBufferAttribute(norm,i).applyNormalMatrix(nm);norm.setXYZ(i,normal.x,normal.y,normal.z);
    }
    const a=new T.Vector3(side*.80,2.104,curve6300Z(side*.80,2.104,zf)-.049);
    const c=new T.Vector3(side*.847,2.54,curve6300Z(side*.847,2.54,zf)-.077);
    const d=c.clone().sub(a),center=c.clone().add(a).multiplyScalar(.5);
    b.add('paint',P.cyl6,new T.Matrix4().compose(center,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(.016,d.length(),.016)),0x989c90);
    b.add('paint',P.cyl,M(a.x,a.y,a.z,0,.052,.036,.052,Math.PI/2),0x848b83);
  }
  pos.needsUpdate=norm.needsUpdate=true;p.paint.computeBoundingSphere();
  // The stored bridge plate covers the foot of the centre door of 6301 but
  // not its blue number panel; steel 7100 has a different, flat tread.
  b.add('paint',folded,M(0,1.399,zf-.130),0x777a75);
  for(const s of [-1,1]) {
    b.add('paint',P.box,M(s*.24,1.289,zf-.137,0,.067,.096,.028),0x656a65);
    b.add('paint',P.cyl,M(s*.25,1.256,zf-.14,0,.054,.113,.054,0,Math.PI/2),0x91938c);
  }
  // Six pressed flutes cross the blue lower cheeks. Break at the gangway,
  // run around the nose corner, and stop before the cab side access door.
  for(const s of [-1,1])for(const y of [1.579,1.641,1.703,1.765,1.827,1.889]){
    const path=[.486,.52,.66,.86,1.05,1.188,1.24,1.28,1.31,1.347,1.38,1.409,1.429,1.442,1.449,1.45,1.45,1.45];
    for(const [low,hi,inset0,inset1,col] of [[-.018,-.004,.001,.010,0x36458c],[-.004,.005,.010,.011,0x47599f],[.005,.019,.011,.001,0x3b4996]]){
      const point=(j:number,dy:number,out:number)=>{
        const x=path[j],{z,angle:ang}=classicNoseSurfaceAt(x,y+dy,zf);
        const extension=j>=path.length-2?(j===path.length-1?.007:.004):0;
        const fade=j===0?.40:j===path.length-1?.08:1;
        return [s*(x+Math.sin(ang)*out*fade),y+dy,z+extension-Math.cos(ang)*out*fade-.001];
      };
      for(let j=1;j<path.length;j++){
        const a=point(j-1,low,inset0),c=point(j,low,inset0),d=point(j,hi,inset1),e=point(j-1,hi,inset1);
        const tr=s>0?[a,d,c,a,e,d]:[a,c,d,a,d,e];b.addTris('paint',tr.flat(),col);
      }
    }
  }
}
