import * as THREE from 'three';
import { basePart, M, P, type GeoBatch } from '../batch';

// Reference: supplied side close-up and the side-on pair of coupled cars.
// Preserve the straight top and upright vent wall in the close-up, with
// short symmetric end bevels seen in the side-on image. The two
// separate dark vent bays have actual recessed cores and pale centre mullions.
export const COOLER_7100_HEIGHT=.306;
const LONGITUDINAL_SCALE=.91;
const W=.656, RIDGE=.645, H=COOLER_7100_HEIGHT, BASE=.026;
const BOX_COLOR=0xc8cccd, WALL_COLOR=0xc3c8c9;
const sideSections=[[-.646,-.536],[-.154,.154],[.536,.646]];
const yLo=.051,yHi=.253;

function coolerShell() {
  // The apparent long slope in the oblique coupled-car photo is not a
  // separate cab-only housing. The orthogonal photo shows equal short
  // bevels at both ends on the standard cooler.
  const z0=-.679, z1=.679;
  const xyz:number[]=[];
  const quad=(a:number[],b:number[],c:number[],d:number[])=>xyz.push(...a,...b,...c,...b,...d,...c);
  const x=W-.024;
  quad([-x,H,-RIDGE],[-x,H,RIDGE],[x,H,-RIDGE],[x,H,RIDGE]);
  // End cap planes slope down to the mounting flange, not round end domes.
  quad([-W,BASE,z0],[-x,H,-RIDGE],[W,BASE,z0],[x,H,-RIDGE]);
  quad([-x,H,RIDGE],[-W,BASE,z1],[x,H,RIDGE],[W,BASE,z1]);
  for(const s of [-1,1]){
    const A=[s*x,H,-RIDGE],B=[s*x,H,RIDGE],C=[s*W,BASE,z0],D=[s*W,BASE,z1];
    const E=[s*W,BASE,-RIDGE],F=[s*W,BASE,RIDGE];
    xyz.push(...(s>0?[...C,...A,...E,...F,...B,...D]:[...C,...E,...A,...F,...D,...B]));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));g.computeVertexNormals();
  const out=basePart(g);g.dispose();return out;
}
const shell=coolerShell();

export function add7100Cooler(b:GeoBatch,z:number,roof:number) {
  const k=LONGITUDINAL_SCALE;
  b.add('paint',P.box,M(0,roof-.024,z,0,1.365,.104,1.38*k),0xaeb2b2);
  b.add('paint',shell,M(0,roof,z,0,1,1,k),BOX_COLOR);
  for(const s of [-1,1]) {
    const band=(lo:number,hi:number,y0:number,y1:number,color:number,x=W,d=.031)=>
      b.add('paint',P.box,M(s*(x-d/2),roof+(y0+y1)/2,z+(lo+hi)*k/2,0,d,y1-y0,(hi-lo)*k),color);
    // Upright long sides and an intact centre inspection panel. The top edge
    // leans slightly inward as on the photographed sheet-metal lid.
    band(-RIDGE,RIDGE,BASE,yLo,WALL_COLOR);
    band(-RIDGE,RIDGE,yHi,.289,WALL_COLOR);
    band(-RIDGE,RIDGE,.288,H,BOX_COLOR,W-.020,.034);
    for (const [a,c] of sideSections) band(a,c,yLo,yHi,WALL_COLOR);
    for (const centre of [-.345,.345]) {
      const a=centre-.191,c=centre+.191;
      band(a,c,yLo,yHi,0x2c2e30,W-.043);
      band(a,a+.013,yLo,yHi,0x777f82);
      band(c-.013,c,yLo,yHi,0x777f82);
      const slats:number[]=[];
      for(let i=-6;i<=6;i++) {
        if(i===0)continue;
        const v=z+(centre+i*.026)*k,x=s*(W-.035);
        const a=[x,roof+yLo+.012,v-.002], c=[x,roof+yHi-.012,v+.002];
        const u=[x,c[1],a[2]], w=[x,a[1],c[2]];
        slats.push(...(s>0?[a,u,c,a,c,w]:[a,c,u,a,w,c]).flat());
      }
      b.addTris('paint',slats,0x45494c);
      band(centre-.009,centre+.009,yLo,yHi,BOX_COLOR,W+.003,.017);
    }
    for(const q of [-.127,0,.127])
      band(q-.010,q+.010,.251,.266,0x969b9b,W+.005,.012);
  }
}
