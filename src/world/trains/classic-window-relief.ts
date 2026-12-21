import { GeoBatch } from '../batch';
import { curve6300Z, fold7100Z } from './c7100-cab';
import { classicNoseSurfaceAt } from './classic-shell';
import { CLASSIC_WINDSCREENS, type ClassicWindow } from './classic-windows';

type P3=[number,number,number];
function lip(w:ClassicWindow,extend:number,zf:number,proud:number,steel:boolean):P3[]{
  const y=(w.top+w.bottom)/2, h=(w.top-w.bottom)/2, p:P3[]=[];
  const r=w.radius+extend;
  for(const [j,[sign,vert]] of ([[1,1],[-1,1],[-1,-1],[1,-1]] as const).entries()){
    const a=w.centre+sign*(w.half-w.radius),b=y+vert*(h-w.radius);
    for(let k=0;k<=5;k++){
      const theta=(j+k/5)*Math.PI/2;
      const x=a+r*Math.cos(theta), yy=b+r*Math.sin(theta);
      // Only the frame return beyond the outer edge of the fixed glazing
      // meets the rounded steel. The opening itself does not bend.
      const z=steel&&Math.abs(x)>1.207?classicNoseSurfaceAt(x,yy,zf).z:(steel ? curve6300Z : fold7100Z)(x,yy,zf);
      p.push([x,yy,z-proud]);
    }
  }
  return p;
}
export function classicWindowRelief(b:GeoBatch,zf:number,steel:boolean){
  for(const w of CLASSIC_WINDSCREENS){
    const mid=w.kind==='gangway';
    const profiles=mid?[[.011,0],[-.006,.009],[-.012,-.011]]
      :[[.042,-.003],[.031,.012],[.018,.015],[.004,.006],[-.009,-.018]];
    const ink=mid?[0x535a55,0x272e2d]:[steel?0x88918f:0x7e8583,0xaeb7b3,0x707874,0x242d2c];
    const rings=profiles.map(([ext,depth])=>lip(w,ext,zf,depth,steel));
    for(let k=1;k<rings.length;k++){
      const a=rings[k-1],d=rings[k], vs:number[]=[];
      for(let j=0;j<a.length;j++){
        const l=(j+1)%a.length;
        vs.push(...a[j],...d[j],...a[l],...d[j],...d[l],...a[l]);
      }
      b.addLocalTris('paint',vs,ink[k-1]);
    }
  }
}
