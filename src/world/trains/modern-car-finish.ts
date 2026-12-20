// Original metre-space artwork and window reveals; no external photographs or textures.
// Reference: Nankai Railway Museum, /traffic/museum/muse/ji0003.html (1000/2000/8000/9000).
import * as THREE from 'three';
import { GeoBatch, M, P } from '../batch';
import { Y0, type Sheet, type V2 } from './common';
import { clip1000Pane } from './c1000-face-contour';
type Unit = '1000' | '2000' | '8000' | '9000';
type Pane = [number, number, number, number]; // from, to, bottom, top (metres)
const faces: Record<Unit, [Pane,Pane]> = {
  '1000': [[.55,1.19,1.94,3.255],[-.237,.237,1.835,3.005]],
  '2000': [[.55,1.16,1.97,3.21],[-.25,.25,1.93,3.067]],
  '8000': [[.504,1.225,2.222,3.149],[-.229,.229,2.122,2.925]],
  '9000': [[.52,1.26,2.10,3.52],[-.29,.29,2.10,3.17]],
};
const entries = (t:Unit): Pane[] => {const [p,c]=faces[t];return [[-p[1],-p[0],p[2],p[3]],c,p];};
const ease = (x:number)=> Math.min(1,Math.max(0,x));
/** Structured grid with rings on the rubber and glass break lines. The close-up pane sits inside
 * the actual fascia, rather than being a second clear sheet over a solid face. No new draw call. */
export function modernFace(t: Unit, half: V2[], r: number, top: number, hw: number, zAt:(x:number,y:number)=>number) {
  const rim=half.map(([x,y])=>[Math.max(0,x-r), y-r*ease(y-top+1)] as V2);
  const ys=new Set(rim.map(p=>p[1])), xs=new Set([-hw,0,hw]);
  const panes=entries(t);
  for(const [xl,xr,yb,yt] of panes) {
    for(const sign of [1,-1]) for(const v of [0,.029,.09]) {
      xs.add(sign===1?xl+v:xr-v);ys.add(sign===1?yb+v:yt-v);
    }
  }
  // Flat fascias need no intermediate planes: the rubber-ring knots and crown
  // already constrain every fold. Sloped 1000/2000 noses need only two additional
  // columns per side to preserve their bow. Avoid tessellating a near-flat sheet.
  if(t==='1000'||t==='2000'){
    xs.add(-.91);xs.add(.91);xs.add(-.39);xs.add(.39);ys.add((Y0+top)/2);
  }
  const list=(set:Set<number>)=>Array.from(new Set(Array.from(set).map(v=>Number(v.toFixed(5))))).sort((a,b)=>a-b);
  const X=list(xs),Y=list(ys),n=X.length, pos:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const y of Y) {
    let j=1;while(j<rim.length-1&&rim[j][1]<y)j++;
    const a=rim[j-1],b=rim[j],w=THREE.MathUtils.lerp(a[0],b[0],ease((y-a[1])/(b[1]-a[1]||1)));
    for(const raw of X) {
      const x=THREE.MathUtils.clamp(raw,-w,w);
      let depth=0;
      for(const [l,h,lo,hi] of panes){
        const radius=.048,cx=(l+h)*.5,cy=(lo+hi)*.5;
        const qx=Math.abs(x-cx)-(h-l)*.5+radius,qy=Math.abs(y-cy)-(hi-lo)*.5+radius;
        const d=radius-Math.hypot(Math.max(qx,0),Math.max(qy,0))-Math.min(0,Math.max(qx,qy));
        depth=Math.max(depth,.037*ease(d/.029));
      }
      pos.push(x,y,zAt(x,y)+depth);uv.push((hw-x)/(2*hw),(y-Y0)/(top-Y0));
    }
  }
  for(let j=1;j<Y.length;j++)for(let i=0;i<n-1;i++){const a=(j-1)*n+i,c=a+n;
    if(pos[a*3]!==pos[(a+1)*3])idx.push(a,c,a+1);
    if(pos[c*3]!==pos[(c+1)*3])idx.push(a+1,c,c+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
/** Brushed metal and enamel are different finishes. Layer on the BODY first, not over the glazing or decals. */
export function skin(s:Sheet, type:Unit, front=false){
  const g=s.c,p=type==='1000',h=s.H,w=s.W;
  g.save();
  const a=g.createLinearGradient(0,0,w*.035,h); const stops:[number,string][]=[
    [0,'rgba(31,43,51,.20)'],[.12,'rgba(245,247,239,.20)'],[.29,'rgba(198,215,219,.12)'],
    [.48,'rgba(33,47,55,.15)'],[.55,'rgba(62,72,75,.19)'],[.65,'rgba(211,218,218,.02)'],
    [.73,'rgba(245,242,231,.16)'],[.93,'rgba(81,82,77,.10)'],[1,'rgba(45,48,45,.30)']];
  for(const [v,c] of stops)a.addColorStop(v,c);g.fillStyle=a;g.fillRect(0,0,w,h);
  if(!front && !p){
    for(let y=0;y<h;y+=2){const light=.013+.013*(1+Math.sin(y*1.71));g.fillStyle='rgba(241,244,236,'+light+')';g.fillRect(0,y,w,1);}
  }
  g.restore();
}
/** Paint the compartment BEHIND the glazing, in local pane coordinates. Nothing here is emissive;
 * the existing set/night/emission pipeline remains responsible for car lights. */
function pane(s:Sheet,p:Pane,kind:Unit,passenger:boolean,phase:number) {
  const [l,r,b,t]=p,g=s.c,left=Math.min(s.X(l),s.X(r)),right=Math.max(s.X(l),s.X(r));
  const top=s.Y(t),height=s.Y(b)-top,w=right-left;
  g.save();g.translate(left,top);g.scale(w,height);
  g.beginPath();g.roundRect(0,0,1,1,[.037]);g.clip();
  const fill=(xy:number[][],c:string)=>{g.fillStyle=c;g.beginPath();xy.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
  const rect=(x:number,y:number,width:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,width,h);};
  let a=g.createLinearGradient(0,0,.12,1);
  const cab=kind==='8000'?'#7a8f8b':kind==='2000'?'#839593':kind==='1000'?'#73868c':'#80918c';
  for(const [f,c] of [[0,passenger?'#657976':cab],[.35,passenger?'#687f7c':'#607575'],[.57,passenger?'#465957':'#455656'],[1,passenger?'#39423e':'#283333']] as const)a.addColorStop(f,c);
  g.fillStyle=a;g.fillRect(0,0,1,1);
  if(passenger){
    // The far wall/windows are set IN from the frame, with a shadow under the luggage rack.
    const dx=.09*Math.sin(phase*9);
    fill([[0,.26],[1,.18],[1,.25],[0,.37]],'rgba(201,209,191,.32)');
    rect(.08+dx,.29,.56,.33,'rgba(147,166,164,.58)');
    rect(.11+dx,.34,.49,.22,'rgba(93,120,124,.65)'); rect(.41+dx,.31,.013,.32,'rgba(53,67,67,.66)');
    fill([[0,.81],[.78,.69],[1,.72],[1,.86],[0,.94]],kind==='2000'?'#52676a':'#675f62');
    rect(.82+dx,.24,.012,.58,'rgba(198,205,191,.65)');
  }else{
    // Side/rear cab apertures and dashboard silhouette read through the glass,
    // not as shiny strokes stuck to the front. Keep actual number/sign regions clear.
    const flip=phase<0;
    g.save();g.globalAlpha=phase===0?.47:.58;if(flip){g.translate(1,0);g.scale(-1,1);}
    fill([[.03,.26],[.48,.32],[.48,.68],[.065,.73]],'#344443');
    fill([[.071,.30],[.438,.35],[.438,.62],[.09,.67]],'#8a9b8f');
    fill([[.09,.55],[.435,.50],[.435,.61],[.09,.66]],'#637975');
    rect(.413,.34,.014,.30,'#4e5f58');
    if(phase===0){
      fill([[.40,.24],[.79,.23],[.81,.66],[.40,.66]],'#303f42');
      fill([[.44,.28],[.76,.27],[.77,.60],[.44,.61]],'#5a6965');
      rect(.85,.29,.018,.42,'#9b9d8d');
    }else{
      fill([[.55,.62],[.87,.60],[.94,.72],[.60,.79]],'rgba(48,59,57,.52)');
      // The opposite cab and the gangway do not have duplicate instrument desks.
      if(phase<0){rect(.58,.59,.17,.18,'#56605a');rect(.60,.61,.13,.108,'#899388');}
    }
    if(phase>0){
      fill([[0,.88],[.16,.82],[.33,.815],[.49,.70],[.76,.67],[.90,.75],[1,.78],[1,1],[0,1]],'#3e4946');
      fill([[.49,.70],[.76,.67],[.9,.75],[.57,.8]],'#58615a');
      rect(.57,.72,.11,.024,'#303a38');rect(.56,.746,.04,.009,'#b4b5a5');
    }else if(phase<0){fill([[0,.90],[.62,.83],[1,.85],[1,1],[0,1]],'#394440');}
    g.restore();
  }
  // Faint reflected gantry lines are a depth cue, not opaque graphics.
  if(!passenger){
    g.save();const q=g.createLinearGradient(0,.05,.83,.91);
    q.addColorStop(0,'rgba(40,56,61,.07)');q.addColorStop(.47,'rgba(108,124,126,.13)');q.addColorStop(1,'rgba(21,32,33,.19)');
    g.fillStyle=q;g.fillRect(0,0,1,1);
    const z=phase===0?.37:phase>0?.24:.61;
    const beam=g.createLinearGradient(0,z-.025,0,z+.07);
    beam.addColorStop(0,'rgba(183,198,202,0)');beam.addColorStop(.47,'rgba(200,211,214,.15)');beam.addColorStop(.55,'rgba(39,53,58,.14)');beam.addColorStop(1,'rgba(52,67,68,0)');
    g.transform(1,phase>0?.07:-.035,0,1,0,0);g.fillStyle=beam;g.fillRect(0,z-.025,1,.10);g.restore();
    // Tint the inner reflective layers en bloc to place them BEHIND the surface.
    rect(0,0,1,1,kind==='9000'?'rgba(20,39,38,.31)':'rgba(20,32,38,.31)');
  }else{
    const x0=.26+.10*Math.sin(phase*.45),q=g.createLinearGradient(x0,0,x0+.65,1);
    q.addColorStop(0,'rgba(46,57,61,.17)');q.addColorStop(.56,'rgba(165,181,183,.09)');q.addColorStop(1,'rgba(37,47,43,.29)');g.fillStyle=q;g.fillRect(0,0,1,1);
  }
  // A single soft sky reflection, not repeated white diagonal racing stripes.
  a=g.createLinearGradient(0,0,.65,1);
  a.addColorStop(0,'rgba(204,218,221,.23)');a.addColorStop(.47,'rgba(182,202,205,.12)');
  a.addColorStop(.52,'rgba(170,191,192,.09)');a.addColorStop(1,'rgba(175,192,192,.05)');
  g.fillStyle=a;g.fillRect(0,0,1,1);
  const shadow=g.createLinearGradient(0,0,0,.20);shadow.addColorStop(0,'rgba(5,15,21,.58)');shadow.addColorStop(1,'rgba(5,15,21,0)');
  g.fillStyle=shadow;g.fillRect(0,0,1,.21);
  rect(0,0,.019,1,'rgba(14,24,25,.67)');rect(0,.971,1,.029,'rgba(160,176,175,.58)');g.restore();
}
export function cabInterior(s:Sheet,t:Unit){
  for(const p of entries(t)) {
    // Cab camera and desk are on local -X (right-hand pane when the train faces the viewer).
    const phase=p[1]<0?1:p[0]>0?-1:0;
    if(t==='1000' && phase!==0) {
      // No artificial dark strip on the outer windscreen. Carry the cabin
      // reflections/interior up to the curved glass edge, not onto the mask.
      const side = -phase, g=s.c;
      g.save(); clip1000Pane(s,side,g);
      pane(s,side<0?[-1.43,-.44,2.025,3.255]:[.44,1.43,2.025,3.255],t,false,phase);
      g.restore();
    } else pane(s,p,t,false,phase);
  }
}
export function sideWindow(s:Sheet,t:Unit,l:number,r:number,lo:number,hi:number,divide=false){
  pane(s,[l,r,lo,hi],t,true,(l+r)*.5);
  if(divide){
    const m=(r+l)/2;s.rect(m-.019,m+.026,lo,hi,'#888f8e',.43,.44);
    s.rect(m-.012,m-.002,lo,hi,'#ccd0cb');
  }
}
export function doorThresholds(s:Sheet, ds:number[], w:number, hi:number){
  for(const d of ds){const l=d-w/2,r=d+w/2;
    s.rect(l-.038,r+.038,hi+.017,hi+.040,'#848c8d',.44,.39);
    s.rect(l-.03,r+.03,hi+.039,hi+.053,'#dce0dd',.4,.30);
    s.rect(l-.021,r+.021,1.105,1.133,'#727b7c',.53,.31);
    s.rect(l-.012,r+.012,1.126,1.141,'#d7d9d3',.44,.38);
  }
}
/** Axlebox covers, brake rigging and bellows. Merged into the existing paint group.
 * Wheel spacing, car length, physics and suspension remain untouched. */
export function truckFinish(b:GeoBatch,L:number,t:Unit){
  const k=t==='2000'?.87:t==='9000'?.91:1;
  for(const end of [-1,1])for(const side of [-1,1]){
    const z=end*(L/2-2.6),x=side;
    b.add('paint',P.box,M(x*.962,.48,z+.02,0,.05,.088,1.7),0x545a58);
    for(const dz of [-1.05,1.05]){
      b.add('paint',P.cyl,M(x*1.00,.43,z+dz,0,.178,.030,.178,0,Math.PI/2),0x676b66);
      b.add('paint',P.cyl6,M(x*1.019,.43,z+dz,0,.095,.022,.095,0,Math.PI/2),0x505652);
    }
    for(const dz of [-.27,.27]){
      b.add('paint',P.box,M(x*.938,.72,z+dz*k,0,.16,.23,.24),0x393d3d);
      b.add('paint',P.box,M(x*1.025,.78,z+dz*k,0,.029,.047,.24),0x555b56);
    }
  }
}
/** Folded cheeks, their return flanges, and a separate coupler. Each class has its own
 * outer contour and opening; the guard is neither glued over nor merged with the body. */
export function frontGuard(b:GeoBatch,t:Exclude<Unit,'8000'>,zf:number, sculpted=false){
  const spec={
    '1000':{hw:1.38,lo:1.13,open:.72,depth:.80,step:.33,base:.255,top:1.034,z:.055,col:0x879291},
    '2000':{hw:1.325,lo:1.03,open:.79,depth:.58,step:.44,base:.32,top:1.025,z:.097,col:0x8c9492},
    '9000':{hw:1.34,lo:1.16,open:.82,depth:.60,step:.40,base:.268,top:1.014,z:.076,col:0x929997},
  }[t];
  const {hw,lo,open,depth,step,base,top,col}=spec,z=zf+spec.z;
  for(const s of [-1,1]){
    // Cross-section rings [upper x, lower x, z], ending on the side. In a three-quarter view
    // this turns away under the side sill instead of looking like a plate hung on the nose.
    const rails=[[open,open-.068,.048],[hw-.21,lo-.095,.067],[hw-.092,lo-.04,.117],[hw-.024,lo-.012,.193],[hw,lo,.315],[hw,lo,depth]];
    for(let i=1;!sculpted&&i<rails.length;i++){
      const A=rails[i-1],B=rails[i];
      const q=(d:number[],u:number)=>[d[1]*s+(d[0]-d[1])*s*u,base+(top-base)*u,z+d[2]+.096*(1-u)];
      const face=(a:number[],bb:number[],c:number[],d:number[],color:number)=>{
        const tris=s>0?[a,bb,c,bb,d,c]:[c,bb,a,c,d,bb];
        b.addTris('paint',tris.flat(),color);
      };
      for(const [l,h,c] of [[0,.035,0x626e70],[.035,.94,col],[.94,1,0x9da5a2]]) face(q(A,l),q(A,h),q(B,l),q(B,h),c);
      const ua=q(A,1),ub=q(B,1),back=(p:number[])=>[p[0]-.03*s,p[1]+.005,p[2]+.055];
      face(ua,back(ua),ub,back(ub),0x58635f);
    }
    const xi=open-.03;
    b.add('paint',P.box,M(s*xi,(base+step)/2,z+.168,0,.15,step-base,.085),col);
    for(const dx of [open+.055,hw-.175])b.add('paint',P.cyl6,M(s*dx,top-.077,z+.069,0,.025,.024,.025,Math.PI/2),0x777f7e);
  }
  b.add('paint',P.box,M(0,(base+step)/2,z+.172,0,2*open-.095,step-base,.095),spec.col);
  b.add('paint',P.box,M(0,step,z+.18,0,1.5,.017,.098),0xaeafaa);
  b.add('paint',P.box,M(0,.834,z+.354,0,1.61,.265,.25),0x353b3c);
  b.add('paint',P.box,M(0,.794,z+.036,0,.245,.238,.465),0x4c5250);
  b.add('paint',P.box,M(.008,.808,z-.166,0,.344,.246,.14),0x535a56);
  b.add('paint',P.box,M(-.083,.83,z-.241,0,.090,.104,.013),0x272f30);
  b.add('paint',P.box,M(.092,.747,z-.245,0,.070,.060,.021),0x727771);
  for(const x of [-.50,.64]){
    b.add('paint',P.cyl6,M(x,.91,z+.129,0,.113,.13,.113,Math.PI/2),0x99998a);
    b.add('paint',P.box,M(x,.773,z+.069,0,.040,.27,.042,-.32),0x353b3a);
    b.add('paint',P.box,M(x+.039,.605,z+.061,0,.042,.13,.047,0,-.49),0x3b4140);
    b.add('paint',P.box,M(x+.09,.572,z+.079,0,.09,.039,.04),0x3c4341);
  }
}

/** Faceted rubber channel, metal edge and two hinges around the sloped central gangway.
 * Thin ribbons follow the same z-field as the frontage, including at the top corners. */
export function gangwayEdge(b:GeoBatch,t:'1000'|'2000',zAt:(x:number,y:number)=>number){
  const lo=t==='1000'?1.21:1.20,hi=t==='1000'?3.275:3.30,rad=t==='1000'?.125:.105;
  const frame=(hw:number,low:number,high:number,width:number,dep:number,color:number)=>{
    const perimeter=(inset:number)=>{
      const rr=rad-inset,edge=hw-inset,l=low+inset,h=high-inset,points:number[][]=[];
      for(const [cx,cy,start] of [[edge-rr,l+rr,-.5],[edge-rr,h-rr,0],[-edge+rr,h-rr,.5],[-edge+rr,l+rr,1]]){
        for(let j=0;j<=4;j++){const a=(start+j*.125)*Math.PI; const x=cx+rr*Math.cos(a),y=cy+rr*Math.sin(a);points.push([x,y,zAt(x,y)-dep]);}
      }return points;
    };
    const out=perimeter(0),inside=perimeter(width);
    for(let j=0;j<out.length;j++){const k=(j+1)%out.length;b.addTris('paint',[...out[j],...inside[j],...out[k],...out[k],...inside[j],...inside[k]],color);}
  };
  frame(.447,lo,hi,.033,.032,0x575e61);frame(.424,lo+.022,hi-.022,.024,.042,0xb4b8b8);
  for(const yy of [lo+.31,hi-.32]){
    b.add('paint',P.box,M(-.410,yy,zAt(-.410,yy)-.037,0,.087,.089,.04),0x929b9a);
    b.add('paint',P.cyl,M(-.431,yy,zAt(-.431,yy)-.060,0,.032,.101,.032),0xaab1ac);
  }
}
