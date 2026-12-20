// Original geometry/paint for the Southern and Koya fleet. Coordinates are metres from rail level.
// The apron derives its upper rim from the body, not from an intersecting scaled box.
import * as THREE from 'three';
import { GeoBatch, M, P, basePart } from '../batch';
import { adder, type Sheet, type V2 } from './common';

interface Apron {
  width: number; r: number; inner: number; lowerInner: number; toe: number;
  depth: number; bottom: number; setback: number; color: number;
  /** World z of the actual shell hem at this front/quarter/side sample. */
  skin: (x: number, dz: number) => number;
  recessedBeam?: boolean;
}
type Point = [number, number, number];
export function apron(b: GeoBatch, spec: Apron) {
  const {width:w, r, inner, lowerInner, toe, depth, bottom, setback, skin, color} = spec;
  const edge=w-r;
  const edgePath: V2[] = Array.from({length:9},(_,i)=>[inner+(edge-inner)*i/8,0]);
  for(let i=1;i<=12;i++) {
    const a=i*Math.PI/24; edgePath.push([edge+r*Math.sin(a),r*(1-Math.cos(a))]);
  }
  edgePath.push([w,depth*.65],[w,depth]);
  const add=adder(b), dark=new THREE.Color(color).multiplyScalar(.47);
  const strips=[0,.08,.87,1]; // mild flare, and rolled lower return
  for(const side of [-1,1]) {
    const p=(i:number,t:number):Point=>{
      const [x,d]=edgePath[i], f=(x-inner)/(w-inner);
      return [side*(x+THREE.MathUtils.lerp(lowerInner-inner,toe-w,f)*(t*.8+t*t*.2)),
        THREE.MathUtils.lerp(1.051,bottom,t), skin(x,d)+.003 +t*setback];
    };
    const pos:number[]=[],idx:number[]=[];
    for(let j=0;j<strips.length;j++) for(let i=0;i<edgePath.length;i++) {
      pos.push(...p(i,strips[j])); if(j&&i){
        const n=j*edgePath.length+i,k=n-edgePath.length;
        const tri=[k-1,k,n-1,k,n,n-1]; if(side<0)tri.reverse(); idx.push(...tri);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals(); b.add('paint',basePart(g),M(0,0,0),color);g.dispose();
    // Exposed thickness at coupler opening / toe; no open back when looking diagonally.
    const caps:number[]=[];
    const lip=(a:Point,c:Point)=>{const A:Point=[a[0]-side*.023,a[1],a[2]+.043],C:Point=[c[0]-side*.023,c[1],c[2]+.043];
      const f=[a,A,c,A,C,c];if(side<0)f.reverse(); caps.push(...f.flat());};
    for(let i=1;i<edgePath.length;i++) lip(p(i-1,1),p(i,1));
    for(let i=1;i<strips.length;i++) lip(p(0,strips[i]),p(0,strips[i-1]));
    b.addTris('paint',caps,dark);
  }
  const z=skin(0,0);
  add(0,bottom+.058,z+setback+.045,lowerInner*2+.07,.116,.12,color);
  // Recessed headstock, drawgear, knuckle pocket and paired brake lines; clear the adjoining cab.
  // The headstock lives inside the narrower opening, behind the most recessed skin.
  // A beam sized to the *upper* opening punches through the blue and red curved wings.
  const beamHalf = spec.recessedBeam ? Math.min(inner, lowerInner) - .03 : inner + .10;
  const beamZ = spec.recessedBeam ? Math.max(z+.31,skin(beamHalf,0)+setback+.14) : z+.31;
  add(0,.83,beamZ,beamHalf*2,.215,.18,0x363d41);
  add(0,.79,z+.07,.225,.235,.39,0x505452);
  add(0,.79,z-.115,.34,.252,.14,0x61615b);
  add(-.062,.805,z-.193,.093,.115,.018,0x22292b);
  add(.044,.75,z-.194,.105,.045,.02,0x848077);
  add(0,.59,z+.05,.48,.096,.22,0x42494b);
  for(const x of [-.48,.42]) {
    const t=new THREE.CatmullRomCurve3([[x,.93,.12],[x-.035,.76,.01],[x+.015,.58,.055],[x+.068,.62,.17],[x+.072,.79,.22]].map(([a,y,d])=>new THREE.Vector3(a,y,z+d)));
    const g=new THREE.TubeGeometry(t,8,.022,5,false);b.add('paint',basePart(g),M(0,0,0),0x353838);g.dispose();
    add(x,.94,z+.10,.084,.09,.08,0x9e9580);
  }
}

// Baked only into existing maps: no photo, texture request or separate transparent draw.
export function cabLight(s: Sheet, clip: V2[], bounds: [number,number,number,number], mode:'split'|'panorama'|'commuter', seatSide=1) {
  const [x0,x1,y0,y1]=bounds, w=x1-x0,h=y1-y0,c=s.c;
  c.save();c.beginPath();clip.forEach(([x,y],i)=>i?c.lineTo(s.X(x),s.Y(y)):c.moveTo(s.X(x),s.Y(y)));c.closePath();c.clip();
  const grad=c.createLinearGradient(s.X(x0),s.Y(y1),s.X(x1),s.Y(y0));
  [[0,'#637d82'],[.26,'#51696e'],[.55,'#32484b'],[.79,'#2a3a3d'],[1,'#3e4d4c']].forEach(([k,v])=>grad.addColorStop(Number(k),String(v)));
  c.fillStyle=grad;c.fillRect(0,0,s.W,s.H);
  const rect=(a:number,d:number,bb:number,t:number,col:string)=>s.rect(x0+a*w,x0+d*w,y0+bb*h,y0+t*h,col);
  const poly=(p:V2[],col:string)=>s.poly(p.map(([u,v])=>[x0+u*w,y0+v*h]),col);
  // Seen through the windscreen: inner window reveal, partition, upholstered back and shallow desk.
  rect(.11,.126,.14,.78,'rgba(16,29,32,.50)');rect(.128,.142,.15,.78,'rgba(183,192,183,.25)');
  rect(.14,.38,.68,.72,'rgba(171,184,173,.20)');
  const bx=seatSide>0?.69:.28;
  poly([[bx-.16,.10],[bx-.13,.39],[bx-.09,.42],[bx+.065,.42],[bx+.105,.38],[bx+.12,.10]],'rgba(38,54,55,.55)');
  poly([[0,.07],[.10,.13],[.29,.19],[.44,.20],[.55,.17],[.76,.16],[1,.12],[1,0],[0,0]],'#344143');
  poly([[.10,.13],[.29,.19],[.45,.20],[.55,.18],[.55,.157],[.29,.174],[.10,.116]],'#647174');
  if(mode!=='panorama'){
    // Inner window rail and the lip of an instrument hood; not a painted-on exterior pillar.
    rect(.83,.85,.15,.72,'rgba(139,157,153,.31)');
    poly([[.27,.18],[.27,.28],[.34,.31],[.42,.30],[.44,.20]],'rgba(35,46,47,.75)');
  }
  if(mode==='panorama'){
    // Broad single sheet, shading curves with the canopy rather than splitting into twin cabs.
    poly([[0,.78],[.20,.87],[.62,.92],[1,.83],[1,.94],[.69,.99],[.24,.96],[0,.88]],'rgba(185,211,218,.23)');
    poly([[0,.52],[.22,.63],[.49,.66],[.80,.61],[1,.48],[1,.52],[.72,.69],[.25,.70],[0,.58]],'rgba(187,205,203,.14)');
  } else {
    poly([[0,.57],[.22,.70],[.65,.82],[1,.85],[1,.77],[.63,.70],[.17,.58],[0,.48]],'rgba(189,210,209,.19)');
    if(mode==='split')rect(0,1,.79,1,'rgba(31,53,50,.46)');
  }
  c.restore();
}
export function pane(s:Sheet,x0:number,x1:number,y0:number,y1:number,rad:number,mode:'split'|'panorama'|'commuter',seatSide=1) {
  const p:V2[]=[];
  for(const [x,y,deg] of [[x1-rad,y1-rad,0],[x0+rad,y1-rad,90],[x0+rad,y0+rad,180],[x1-rad,y0+rad,270]])
    for(let i=0;i<=6;i++){const a=(deg+i*15)*Math.PI/180;p.push([x+rad*Math.cos(a),y+rad*Math.sin(a)]);}
  s.poly(p,'#425559',.39,.08);cabLight(s,p,[x0,x1,y0,y1],mode,seatSide);
}
export function wiper(b:GeoBatch,side:number,base:V2,joint:V2,tip:V2,zAt:(x:number,y:number)=>number) {
  const at=([x,y]:V2,lift:number)=>new THREE.Vector3(side*x,y,zAt(side*x,y)-lift);
  const arm=(a:THREE.Vector3,c:THREE.Vector3,width:number,depth:number,col:number)=>{
    const d=c.clone().sub(a),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
    b.add('paint',P.box,new THREE.Matrix4().compose(a.clone().lerp(c,.5),q,new THREE.Vector3(width,d.length(),depth)),col);
  };
  const a=at(base,.036),j=at(joint,.043),t=at(tip,.045);
  b.add('paint',P.sphere,M(a.x,a.y,a.z,0,.058,.057,.043),0x394244);
  arm(a,j,.023,.021,0x454e4e);
  arm(j.clone().lerp(t,-.36),t,.030,.026,0x222b2c);
}

/** Shallow reveal / glimpse of seat backs. Use only inside actual passenger windows. */
export function coachView(s:Sheet,a:number,z:number,y0:number,y1:number,spacing:number,seat:string) {
  const c=s.c, left=Math.min(s.X(a),s.X(z)), width=Math.abs(s.X(z)-s.X(a));
  c.save();c.beginPath();c.roundRect(left,s.Y(y1),width,s.Y(y0)-s.Y(y1),3);c.clip();
  const seats=Math.max(1,Math.round((z-a)/spacing)),pitch=(z-a)/seats;
  for(let i=0;i<seats;i++) {
    const x=a+pitch*(i+.52),w=Math.min(.42,.62*pitch);
    s.poly([[x-w*.6,y0+.015],[x-w*.48,y0+.20],[x-w*.37,y0+.28],[x+w*.23,y0+.29],[x+w*.43,y0+.235],[x+w*.48,y0+.02]],seat);
    s.rect(x-w*.36,x+w*.26,y0+.21,y0+.256,'rgba(189,194,183,.23)',undefined,undefined,.018);
  }
  s.rect(a,z,y1-.032,y1,'rgba(15,25,28,.45)');
  s.rect(a,z,y0+.018,y0+.04,'rgba(159,178,179,.36)');
  c.restore();
}


// Draw a recessed stamped jamb and its light-catching flange onto the existing material.
// Rectangular door location, windows, boarding registration and opened texture stay unchanged.
export function doorReveal(s: Sheet, z: number, half: number, low: number, high: number,
  mode: 'fold' | 'slide' | 'crew', open = false) {
  const a=z-half, b=z+half;
  s.rect(a-.023,a+.019,low,high,'#60686b',.61,.21);
  s.rect(b-.014,b+.012,low,high,'#646b6e',.48,.29);
  s.rect(a-.038,a-.026,low+.042,high-.07,'#d6dad7',.29,.59);
  s.rect(b+.012,b+.027,low+.042,high-.07,'#d0d4d2',.32,.51);
  s.rect(a,b,high-.027,high,'#565d61',.59,.17);
  s.rect(a,b,low-.022,low+.009,'#a6afb0',.38,.67);
  if(open)return;
  if(mode==='fold') {
    for(const k of [-1,1])s.rect(z+k*.069-.017,z+k*.069+.017,1.70,1.82,'#4a5256',.39,.52,.011);
  } else {
    const x=mode==='crew'?b-.08:a+.084;
    s.rect(x-.028,x+.028,1.75,1.89,'#8b9698',.38,.55,.012);
    s.rect(x-.015,x+.015,1.777,1.861,'#464f53',.50,.19,.007);
  }
}

// Shaped roof HVAC lid. Its rim is an extrusion of the original section; not a box on a box.
let coolerPart:ReturnType<typeof basePart>|undefined;
export function profiledRoofCooler(b:GeoBatch,z:number,roof:number,width:number,height:number,len:number,col:number,sideIntakes=true) {
  if(!coolerPart) {
    const sec=new THREE.Shape();
    sec.moveTo(-.50,0);sec.lineTo(.50,0);sec.lineTo(.46,.67);sec.quadraticCurveTo(.44,.88,.39,.91);
    sec.quadraticCurveTo(.02,1.08,-.39,.91);sec.quadraticCurveTo(-.44,.88,-.46,.67);sec.closePath();
    const g=new THREE.ExtrudeGeometry(sec,{depth:.96,curveSegments:5,bevelEnabled:true,bevelSize:.015,bevelThickness:.02,bevelSegments:3});
    g.translate(0,0,-.48);coolerPart=basePart(g);g.dispose();
  }
  const add=adder(b);
  b.add('paint',coolerPart,M(0,roof-.016,z,0,width,height,len),col);
  // Dark intake at the low side, then the filter's fine horizontal ribs.
  if(sideIntakes)for(const x of [-1,1])for(const d of [-.29,.29]) {
    add(x*width*.478,roof+height*.23,z+len*d,.011,height*.23,len*.26,0x515959);
    add(x*width*.488,roof+height*.24,z+len*d,.013,.012,len*.245,0x929994);
  }
  for(const d of [-.26,0,.26])
    add(0,roof+height*.985,z+len*d,width*.52,.015,len*.074,0x5f6968);
}
