// Body-coordinate profiles for 281-series Haruka, not the later 271 or the 225.
import * as THREE from 'three';
import { GeoBatch, M, P } from '../batch';
import { addCrossArm, addEndWall, addUnderfloor, adder, canvasTexture, cv, shellGeo, Y0, type V2 } from './common';
import { BLUE281, HW281, LB281, TOP281, WIND_OUTLINE281, Z281, cab281, variant281 } from './jr281-skin';

// [height, half width, centre setback from the leading equipment, curvature]
// The blunt white cheek and the rearward rake of the windshield are intentionally
// different curves. The radius goes around to the side without a box-cap seam.
const rows = [
  [Y0,1.29,.57,1.44],[1.20,1.36,.36,1.61],[1.41,1.403,.22,1.86],[1.59,1.427,.157,1.92],
  [1.79,1.438,.127,1.93],[2.04,1.442,.106,1.87],[2.26,1.444,.109,1.82],[2.49,1.444,.131,1.70],
  [2.70,1.441,.199,1.62],[2.83,1.431,.293,1.56],[2.99,1.418,.444,1.53],[3.15,1.401,.642,1.53],
  [3.31,1.372,.842,1.55],[3.44,1.326,1.052,1.49],[3.55,1.262,1.241,1.43],[3.64,1.167,1.411,1.34],
  [3.72,1.016,1.565,1.25],[3.781,.796,1.754,1.12],[3.830,.514,1.924,1.07],[3.852,.254,2.041,1.01],[TOP281,0,2.178,1],
];
const COLLAR=-Z281+2.43;
const mix=THREE.MathUtils.lerp, sat=THREE.MathUtils.clamp;
const roofSect=rows.map(([y,w]):V2=>[w,y]);

// Fit a monotone cubic to the photographed profile without sharp rings at each sample.
const grad=rows.map((r,i)=>r.map((n,k)=>{
  const a=rows[i-1],b=rows[i+1];
  if(!a)return (b[k]-n)/(b[0]-r[0]); if(!b)return (n-a[k])/(r[0]-a[0]);
  const u=(n-a[k])/(r[0]-a[0]),v=(b[k]-n)/(b[0]-r[0]);
  return u*v<=0?0:2*u*v/(u+v);
}));
function profile(y:number) {
  const H=sat(y,Y0,TOP281), i=Math.max(1,rows.findIndex(r=>r[0]>=H));
  const a=rows[i-1],b=rows[i],d=b[0]-a[0],t=sat((H-a[0])/d,0,1);
  const z=a.map((n,k)=>mix(n,b[k],t*t*(3-2*t))+d*t*(1-t)*((1-t)*grad[i-1][k]-t*grad[i][k]));
  return {w:z[1],depth:z[2],p:z[3]};
}
function glassInset(x:number,y:number) {
  let inside=false,dist=Infinity;
  // The recess is zero at the windshield outline, so the steel and rubber meet.
  for(let i=0,j=WIND_OUTLINE281.length-1;i<WIND_OUTLINE281.length;j=i++) {
    const [ax,ay]=WIND_OUTLINE281[j],[bx,by]=WIND_OUTLINE281[i],dx=bx-ax,dy=by-ay;
    if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    const h=sat(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
    dist=Math.min(dist,Math.hypot(x-ax-dx*h,y-ay-dy*h));
  }
  return inside ? .031*THREE.MathUtils.smoothstep(dist,0,.105) : 0;
}
export function noseZ281(x:number,y:number) {
  const {w,depth,p}=profile(y);
  const u=w>0?sat(Math.abs(x)/w,0,1):0;
  const z0=-Z281+depth;
  return mix(z0,COLLAR,Math.pow(1-Math.sqrt(Math.max(0,1-u*u)),p))+glassInset(x,y);
}
function frontGeo() {
  const pos:number[]=[],uv:number[]=[],ind:number[]=[],cols=58,ny=66;
  for(let j=0;j<=ny;j++) {
    const y=mix(Y0,TOP281,j/ny),sect=profile(y);
    for(let i=0;i<=cols;i++) {
      const a=(i/cols-.5)*Math.PI,x=Math.sin(a)*sect.w;
      const z=sect.w>1e-5?noseZ281(x,y):mix(-Z281+sect.depth,COLLAR,1-Math.cos(a));
      pos.push(x,y,z);uv.push((HW281-x)/(2*HW281),(y-Y0)/(TOP281-Y0));
      if(i<cols&&j<ny) {
        const k=j*(cols+1)+i,l=k+cols+1;
        ind.push(k,l,k+1,k+1,l,l+1);
      }
    }
  }
  return finish(pos,ind,uv);
}
function finish(pos:number[],ix:number[],uv?:number[]) {
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(ix);g.computeVertexNormals();return g;
}
export function shell281(cab: boolean) {
  return shellGeo(roofSect,[{z:cab?COLLAR:-Z281,inset:0},{z:Z281,inset:0}],TOP281,LB281);
}
let face:THREE.BufferGeometry|undefined;
export const nose281=()=>face??=frontGeo();

function skirtGeo281() {
  const pos:number[]=[],indices:number[]=[],cols=24,ny=12;
  // Left and right pressed blue pieces, shaped to let the coupler and the
  // vertical tail markers occupy the recessed, dark pocket in the middle.
  for(const d of [-1,1]) {
    const offset=pos.length/3;
    for(let j=0;j<=ny;j++) {
      const v=j/ny;
      for(let i=0;i<=cols;i++) {
        const a=i/cols;
        const x=d*mix(v<.80?.41:mix(.41,0,(v-.80)/.20),mix(1.14,1.29,v),a);
        const y=mix(.45+.10*Math.pow(a,3)+.03*(1-a),Y0,v);
        const back=(1-v)*(.25+.24*a);
        const z=noseZ281(x,Y0)+back-.012;pos.push(x,y,z);
        if(i<cols&&j<ny) {
          const k=offset+j*(cols+1)+i,l=k+cols+1;
          if(d>0)indices.push(k,l,k+1,k+1,l,l+1);else indices.push(k,k+1,l,k+1,l+1,l);
        }
      }
    }
  }
  return finish(pos,indices);
}

function ac281() {
  const rings=[[-1.72,.53,.039],[-1.61,.73,.122],[-1.40,.81,.233],[-1.20,.83,.246],[1.20,.83,.246],[1.40,.81,.233],[1.61,.73,.122],[1.72,.53,.039]];
  const points:number[]=[],ix:number[]=[],n=16;
  for(let j=0;j<rings.length;j++){
    const [z,w,h]=rings[j];
    for(let k=0;k<=n;k++){
      const a=k/n*Math.PI;
      points.push(-w*Math.cos(a),h*Math.pow(Math.sin(a),.49),z);
      if(j+1<rings.length&&k<n){
        const p=j*(n+1)+k,q=p+n+1;ix.push(p,p+1,q,p+1,q+1,q);
      }
    }
  }
  return finish(points,ix);
}

const touch=THREE.MathUtils.degToRad;
const acGeo=ac281(),apron=skirtGeo281();
const apronMat=new THREE.MeshStandardMaterial({color:BLUE281,metalness:.20,roughness:.36,side:THREE.DoubleSide});
const acMat=new THREE.MeshStandardMaterial({color:0xb1bac0,metalness:.34,roughness:.41,side:THREE.DoubleSide});

function addEnd281(b:GeoBatch,z:number, facing:number) {
  const add=adder(b);
  // Flat car-end sheet, steps, each shared intermediate gangway and its bellows.
  addEndWall(b,z,roofSect,TOP281,HW281,0xb7bcc0);
  add(0,2.40,z+facing*.043,1.01,2.14,.11,0x353b3e);
  add(0,2.4,z+facing*.11,.878,2.06,.145,0x52595d);
  add(0,2.37,z+facing*.190,.65,1.87,.026,0x292f35);
  add(0,1.295,z+facing*.18,.93,.13,.19,0x666e76);
  for(const d of [-1,1]) {
    for(let i=0;i<5;i++) add(d*(.497-i*.013),2.41,z+facing*(.079+i*.030),.048,2.04,.021,i%2===0?0x72787c:0x40494d);
    add(d*.911,2.15,z+facing*.083,.043,.55,.026,0x5d696f);
    add(d*.822,.91,z+facing*.083,.171,.12,.23,0x3b4145);
  }
}

export type Mode281='head'|'tail'|'joint'|'mid';
export function hardware281(cab:boolean,pan:boolean,mode:Mode281) {
  const b=new GeoBatch(), add=adder(b),glow=adder(b,'emit'),root=new THREE.Group();
  addUnderfloor(b,LB281,cab?'head':pan?'pan':'mid',{support:'jr-bolsterless',frame:0x2d353d,equip:0x68665f,bogie:0x3d4040,equipmentDetail:true,frontCut:cab?1.25:0});
  addEnd281(b,Z281,1);
  if(!cab)addEnd281(b,-Z281,-1);
  else {
    const skirt=new THREE.Mesh(apron,apronMat);skirt.name='blue-apron-pressed';root.add(skirt);
    add(0,.73,-Z281+.63,1.66,.48,.43,0x242932);
    add(0,.62,-Z281+.356,.49,.35,.634,0x596369);
    add(0,.654,-Z281+.040,.308,.20,.133,0x9fa8a9);
    add(0,.645,-Z281-.045,.167,.106,.05,0x383d43);
    add(0,.43,-Z281+.20,.67,.08,.326,0x40474b);
    for(const d of [-1,1]) {
      const x=d*.958,y=1.55,z=noseZ281(x,y);
      const dx=(noseZ281(x+.02,y)-noseZ281(x-.02,y))/.04;
      const angle=-Math.atan(dx);
      b.add('paint',P.cyl,M(x,y,z-.016,angle,.355,.046,.144,Math.PI/2),0x343838);
      b.add('paint',P.cyl,M(x,y,z-.045,angle,.297,.029,.113,Math.PI/2),0x8f9c96);
      b.add(mode==='head'?'emit':'paint',P.cyl,M(x,y,z-.061,angle,.244,.020,.089,Math.PI/2),mode==='head'?0xffedc7:0x343a3d);
      add(d*.670,.727,-Z281+.47,.133,.327,.067,0x23282c);
      add(d*.680,.74,-Z281+.418,.076,.246,.034,mode==='tail'?0x72231c:0x542d30);
      if(mode==='tail') glow(d*.680,.74,-Z281+.395,.055,.215,.018,0xf5382c);
      add(d*.36,.48,-Z281+.078,.036,.245,.052,0x34383d,d*.14,touch(-12),d*.30);
      add(d*.27,.38,-Z281+.085,.135,.057,.070,0x666862,d*.15);
      // Low-profile real wiper arms follow the windscreen surface, not the nose.
      const wx=d*.76,wy=2.91,wz=noseZ281(wx,wy)-.037;
      b.add('paint',P.box,M(wx,wy,wz,d*-.31,.033,.36,.024,-.83,d*.69),0x313639);
      b.add('paint',P.box,M(d*.684,2.874,noseZ281(d*.684,2.874)-.034,d*-.22,.351,.028,.021,-.44,d*.24),0x242a30);
    }
    add(0,2.039,noseZ281(0,2.039)-.027,.35,.028,.035,0xdde1d9);
  }
  for(const z of [-3.02,3.02]) {
    const ac=new THREE.Mesh(acGeo,acMat);ac.name='wau703-ac-cover';ac.position.set(0,TOP281+.015,z);root.add(ac);
    add(0,TOP281+.028,z,1.34,.059,3.47,0x818e94);
    for(const dz of [-.81,.81]) {
      add(0,TOP281+.241,z+dz,.97,.020,.61,0x64777d);
      for(let k=-4;k<=4;k++)add(k*.103,TOP281+.254,z+dz,.035,.013,.56,0x9eacb0);
      for(const d of [-1,1]) for(let i=-3;i<=3;i++)add(d*.788,TOP281+.117,z+dz+i*.070,.047,.070,.034,0x5f7079);
    }
  }
  if(pan) {
    for(const d of [-1,1])add(d*.29,TOP281+.08,6.7,.144,.13,.51,0x826c5a);
    addCrossArm(b,6.77,TOP281);
  }
  const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.27});
  b.build({paint,emit:new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})},root);
  return root;
}

const markPlane=new THREE.PlaneGeometry(1,1);
const marks=new Map<string,THREE.MeshBasicMaterial>();
function markInk(text:string,color:string) {
  const key=text+'|'+color;
  let material=marks.get(key);
  if(!material){
    const [canvas, g]=cv(320,64);
    g.fillStyle=color;g.font='600 54px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,160,33,311);
    material=new THREE.MeshBasicMaterial({map:canvasTexture(canvas,true),transparent:true,depthWrite:false});
    marks.set(key,material);
  }
  return material;
}
export function add281Lettering(body:THREE.Group,no:number) {
  const spec=variant281(no),z=(f:number)=>(f-.5)*LB281;
  const render=(text:string,color:string,pz:number,y:number,width:number,height:number)=>{
    const widthAtHeight=profile(y).w;
    for(const side of [-1,1]){
      const m=new THREE.Mesh(markPlane,markInk(text,color));
      m.name=text;
      m.position.set(side*(widthAtHeight+.014),y,pz);
      m.rotation.y=side*Math.PI/2;
      m.scale.set(width,height,1);
      body.add(m);
    }
  };
  // One outward-facing decal per flank: a shared body atlas would mirror the text.
  render(spec.name,'#485058',z(.51),1.363,.51,.105);
  if(cab281(no)){
    const pos=no===1?z(spec.glass[0])-1.42:no===6?z(.408):z(spec.glass[0])-1.15;
    render('はるか','#663e64',pos,1.925,.43,.136);
    render('KANSAI AIRPORT EXPRESS','#475363',pos,1.751,1.03,.089);
  }
  if(no===1)render('G','#f5f5eb',z(.814),2.680,.128,.125);
  if(no===6)render('HARUKA','#304e84',-Z281+6.37,2.456,1.33,.204);
}
