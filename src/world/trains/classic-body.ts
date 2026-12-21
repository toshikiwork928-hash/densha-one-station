// The 1969 steel cars and the stainless cars keep their stock meshes and liveries.
// In particular the two lights sit ABOVE a three-window cab, and the open guard
// is never filled in with a skirt from a newer vehicle.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { basePart, GeoBatch, M, P } from '../batch';
import { curve6300Z, fold7100Z, fold7100SurfaceAt, HEADLAMP_Y_7100, BODY_WIDTH_FACTOR_7100, yaw7100 } from './c7100-cab';
import { addClassicFrontContour, CLASSIC_LAMP_X } from './classic-front-contour';
import { classicWindowRelief } from './classic-window-relief';
import { classicShell } from './classic-shell';
import { buildCommuterCar } from './commuter';
import type { CarKind, CarParts } from './common';

export type ClassicVariant = '7100' | '7169F' | '6300';
export function classicDoors(len:number,head:boolean,ss:boolean) {
  return ss ? [head?-6.8:-7.2,-2.4,2.4,7.2] :
    (head?[.185,.417,.649,.88]:[.13,.362,.594,.826]).map(v=>(v-.5)*len);
}
// Closed, raised rubber-channel and milled sash. Vertices follow the actual cab
// surface rather than a flat card; one batch for both sides and no extra draw.
function reveal(b:GeoBatch,cx:number,cy:number,w:number,h:number,r:number,zf:number,ss:boolean) {
  function loop(grow:number, depth:number) {
    const out:T.Vector3[]=[];
    for (let q=0;q<4;q++) for(let i=0;i<=4;i++){
      const a=(q+i/4)*Math.PI*.5;
      const x=cx+([1,-1,-1,1][q])*(w*.5-r)+(r+grow)*Math.cos(a);
      const y=cy+([1,1,-1,-1][q])*(h*.5-r)+(r+grow)*Math.sin(a);
      out.push(new T.Vector3(x,y,(ss ? curve6300Z : fold7100Z)(x,y,zf)-depth));
    } return out;
  }
  const indices=[[-.004,.006],[.008,.028],[.021,.034],[.034,.022],[.042,.005]];
  const loops=indices.map(([g,d])=>loop(g,d));
  for(let k=1;k<loops.length;k++){
    const a=loops[k-1],c=loops[k],p:number[]=[];
    for(let j=0;j<a.length;j++){
      const n=(j+1)%a.length;
      for(const v of [a[j],a[n],c[n],a[j],c[n],c[j]])p.push(v.x,v.y,v.z);
    }
    b.addLocalTris('paint',p,[0,0x333a38,0x4e5654,0xa4aaa5,0x707672][k]);
  }
}
// 7120の格納時の輪郭を7177の張り出し方向へ倒した概形。奥行きは写真からの推定。
const treadOutline = new T.Shape();
treadOutline.moveTo(-.37, 0);
treadOutline.lineTo(.37, 0);
treadOutline.lineTo(.37, .105);
treadOutline.lineTo(.252, .365);
treadOutline.lineTo(.218, .391);
treadOutline.lineTo(-.218, .391);
treadOutline.lineTo(-.252, .365);
treadOutline.lineTo(-.37, .105);
treadOutline.closePath();
const tread7100 = basePart(new T.ExtrudeGeometry(treadOutline, {
  depth: .022, bevelEnabled: true, bevelSegments: 1, bevelSize: .003, bevelThickness: .003,
}).rotateX(-Math.PI / 2));

// 7100 side photo: the open truck has two tapered hanging bolster/anchor
// brackets, not a solid rectangular curtain over the wheels. Keep the
// mechanical truck and axle dimensions, bridge the actual 0.15 m opening.
const support7100 = basePart(new T.ExtrudeGeometry(new T.Shape([
  new T.Vector2(-.19,.995),new T.Vector2(.18,.995),
  new T.Vector2(.11,.72),new T.Vector2(.035,.47),
  new T.Vector2(-.055,.47),new T.Vector2(-.15,.75),
]), {depth:.095,bevelEnabled:false}).translate(0,0,-.0475).rotateY(Math.PI*.5));

function add7100TruckSupport(b:GeoBatch,z:number) {
  // Inner centre pivot overlaps both the existing crossbeam (top .79)
  // and the body underframe (bottom .94); the outer members leave daylight.
  b.add('paint',P.cyl,M(0,.866,z,0,.72,.19,.72),0x414441);
  b.add('paint',P.cyl,M(0,.966,z,0,.84,.07,.84),0x565955);
  for (const s of [-1,1]) {
    b.add('paint',P.box,M(s*.89,.973,z,0,.25,.13,.96),0x51544f);
    for(const dz of [-.32,.32])
      b.add('paint',support7100,M(s*.95,0,z+dz,dz<0?0:Math.PI),0x555851);
    b.add('paint',P.box,M(s*.92,.49,z,0,.13,.09,.90),0x4b4e49);
    // Small attachment caps at the frame, not decoration on the body.
    for(const dz of [-.32,.32])
      b.add('paint',P.cyl,M(s*1.007,.965,z+dz,0,.068,.026,.068,0,Math.PI/2),0x696c65);
  }
}

export function buildClassicBody(v:ClassicVariant,k:CarKind,len:number,pan:readonly number[]):CarParts {
  const ss=v==='6300',green=v==='7169F', head=k==='head',zf=-len*.5, b=new GeoBatch();
  const bodyWidth=ss?null:new T.Matrix4().makeScale(BODY_WIDTH_FACTOR_7100,1,1);
  b.parent=bodyWidth;
  const original=buildCommuterCar('old',k,len,ss,pan,green);
  const p={...original,...classicShell(len,head,ss)};
  original.shell.dispose(); original.face?.dispose();
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0,rz=0,rx=0)=>
    b.add('paint',P.box,M(x,y,z,yaw,w,h,d,rx,rz),c);
  if(head) {
    addClassicFrontContour(b,p,zf,ss);
    classicWindowRelief(b,zf,ss);
    for(const [cx,w] of [[-.855,.65],[0,.51],[.855,.65]])reveal(b,cx,2.545,w,.79,.044,zf,ss);
    // Draw the folds of the steel lower edge back around the front corner;
    // leave the perforated guard below it open to both wheels and daylight.
    for(const sign of [-1,1]){
      for(let i=0;i<12;i++){
        const a=i/12,bx=(i+1)/12;
        const edge=(t:number,y:number)=>{
          const x=.40+t*1.025;
          const end=Math.max(0,(t-.79)/.21);
          return [sign*x,y,(ss ? curve6300Z : fold7100Z)(x,y,zf)+.008+.19*end**2];
        };
        const p0=edge(a,1.078), p1=edge(bx,1.078),p2=edge(bx,1.054),p3=edge(a,1.054);
        const tris=sign>0?[p0,p1,p2,p0,p2,p3]:[p0,p2,p1,p0,p3,p2];
        b.addLocalTris('paint',tris.flat(),green?0x3a6448:ss?0x929892:0xa4aaa5);
      }
      const baseX=CLASSIC_LAMP_X*sign,lampY=ss?3.62:HEADLAMP_Y_7100;
      // The independently switched centre lens remains fully unobstructed;
      // these rings are the case lip and its shaded lower flange.
      for(const [rad,cl,dep] of [[.106,0x969890,.138],[.094,0xd4d4c5,.147]]){
        const vs:number[]=[];
        for(let i=0;i<20;i++){
          const make=(j:number,k:number)=>[baseX+k*Math.cos(j*Math.PI/10),lampY+k*Math.sin(j*Math.PI/10),zf-dep];
          vs.push(...make(i,rad),...make(i+1,rad-.009),...make(i+1,rad),...make(i,rad),...make(i,rad-.009),...make(i+1,rad-.009));
        }
        b.addLocalTris('paint',vs,cl);
      }
    }
    b.parent=null;
    const couplerZ=zf+(ss?.09:0)-.271;
    box(.013,.825,couplerZ,.11,.075,.024,0x383a35);
    box(-.094,.847,couplerZ-.007,.062,.072,.019,0x252824);
    for(const x of [-.119,.118])for(const y of [.735,.905]){
      b.add('paint',P.cyl6,M(x,y,couplerZ-.008,0,.030,.011,.030,Math.PI/2),0xa2a194);
    }
    b.parent=bodyWidth;
    // Subtle upper gutter and return on the route roller box, mounted on
    // the same glass curve. No lettering or luminous display pixel is masked.
    const dispZ=curve6300Z(.85,3.15,zf),dispYaw=-Math.atan(.30*(.85-.46));
    if (ss) box(.85,3.277,dispZ-.017,.60,.017,.033,green?0x6d826e:0x9ca39e,dispYaw);
    if (ss) {
      box(0,1.172,zf-.095,.855,.024,.156,0x535851);
      box(0,1.206,zf-.24,.865,.020,.020,0xb0b1a6);
      for(const x of [-.30,-.14,.02,.18,.34])box(x,1.228,zf-.12,.054,.017,.12,0x7a7e75);
    } else {
      // Hinge sill seats in the centre panel. Keep the tapered nose clear.
      box(0, 1.177, zf-.042, .81, .038, .098, 0x585d5d);
      b.add('paint', tread7100, M(0, 1.195, zf-.052), 0x999990);
      for (const x of [-.18, .18]) {
        box(x, 1.219, zf-.107, .064, .011, .107, 0x797d79);
        b.add('paint', P.cyl, M(x, 1.211, zf-.058, 0, .048, .10, .048, 0, Math.PI/2), 0x858984);
      }
    }
    for(const s of [-1,1]) {
      // Window sill contact and roof lamp bezel; lens/emission are unchanged.
      const x=.855*s,z=(ss ? curve6300Z : fold7100Z)(x,2.12,zf), yaw=ss ? -Math.atan(.30*(Math.abs(x)-.46))*s : yaw7100(x);
      box(x,2.098,z-.035,.625,.017,.025,0x767e79,yaw);
      // Narrow rolled opening around the existing guard, follows its rake.
      const yy=green?0x345f47:0x88908e;
      const points=[new T.Vector3(s*1.325,1.04,ss?zf+.273:fold7100SurfaceAt(s*1.325,1.04,zf,1.43).z-.010),
        new T.Vector3(s*1.110,.307,zf+.102+(ss?.09:0))];
      const [a,c]=points, d=c.clone().sub(a), center=a.clone().add(c).multiplyScalar(.5);
      const m=new T.Matrix4().compose(center,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(.039,d.length(),.031));
      b.add('paint',P.cyl6,m,yy);
      const l=.98*s,lz=curve6300Z(l,1.28,zf);
      // Thin upper weather lip; never mask the signaller or red tail lens.
      if (ss) box(l,1.374,lz-.045,.218,.018,.067,green?0x34593f:0xa6aaa5,yaw);
    }
  }
  for(const s of [-1,1]){
    b.parent=bodyWidth;
    for(const z of classicDoors(len,head,ss)){
      // Only fixed jamb and threshold. No modelled door leaf in the open area.
      box(s*1.453,1.162,z,.029,.025,1.285,0xa3a8a2);
      box(s*1.451,3.084,z,.018,.029,1.35,ss?0x909997:green?0x768870:0xa0a4a6);
    }
    b.parent=null;
    for(const bogie of [-len*.5+2.6,len*.5-2.6]){
      const iron=ss?0x575954:0x535650;
      // Axleboxes, spring seats and brake linkage outside the existing wheels.
      // On the 6300 the long triangular links suggest the S-shaped Minden guides.
      for(const sign of [-1,1]){
        const axle=bogie+sign*1.05;
        box(s*.99,.52,axle,.16,.16,.30,iron);
        b.add('paint',P.cyl,M(s*1.085,.47,axle,0,.162,.039,.162,0,Math.PI/2),0x70736a);
        box(s*1.015,.445,bogie+sign*.65,.061,.065,ss?.65:.45,0x4a4d48,0,0,sign*(ss?.22:.10));
        box(s*.989,.61,bogie+sign*.86,.12,.054,.43,0x68685c);
      }
      b.add('paint',P.cyl,M(s*.92,.66,bogie,0,.46,.10,.46),0x555751);
      b.add('paint',P.cyl,M(s*.92,.736,bogie,0,.49,.038,.49),0x737369);
    }
    // Hinged access panels and latches stay below the floor line, separate
    // from the skirt and bogies. Steel fits are dull, not bright chrome.
    if (!ss) for(const z of [-3.05,-2.5,-1.95,1.8,2.35,2.9]){
      box(s*.91,.71,z,.055,.38,.51,0x4a4d48);
      box(s*.951,.82,z+.13,.035,.047,.080,0x808077);
    }
  }
  if (!ss) for(const z of [-len*.5+2.6,len*.5-2.6]) add7100TruckSupport(b,z);
  const extra=b.geometry('paint')!;
  const merged=mergeGeometries([p.paint,extra],false);
  if(!merged) throw new Error('classic geometry attributes differ');
  p.paint.dispose(); extra.dispose(); p.paint=merged;
  if(bodyWidth){
    // The original artwork and every attached light share the same nominal
    // exterior X coordinate. Scale these geometries once, preserve UV, and
    // use Three's normal transformation for the new wing/corner angle.
    for(const mesh of new Set([p.shell,p.face,p.glass,p.led,p.led2,p.head,p.tail,p.marks?.l,p.marks?.r]))
      mesh?.applyMatrix4(bodyWidth);
    for(const glow of p.glows)glow.applyMatrix4(bodyWidth);
  }
  return p;
}
