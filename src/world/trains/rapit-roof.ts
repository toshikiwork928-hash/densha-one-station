import type { GeoBatch } from '../batch';
import { Vector3 } from 'three';
import { rapitParts } from './rapit-parts';
import { sideWidth, RAPIT_BLUE } from './rapit-profile';

// Short, ribbed shoulder inlet ahead of the full-length cooler shroud.
export function addRapitRoof(b:GeoBatch,hz:number,head:boolean,pan:boolean) {
  const {block,patch,wire,stroke}=rapitParts(b,hz);
  const V=Vector3;
  if(head)for (const s of [-1,1]) {
    // The first fins are aft of the lamps, angled along the slope of the roof.
    patch(s,6,9,(i,j)=>{
      const y=3.357+j*.287;
      return new V(s*(sideWidth(y)+.016),y,4.33-(1.40-.10*j)*i);
    },0x0d1d49);
    for(let i=0;i<17;i++) {
      const z=2.977+i*.080;
      const a=new V(s*(sideWidth(3.36)+.027),3.36,z),d=new V(s*(sideWidth(3.642)+.026),3.642,z+.082);
      const m=new V(s*(sideWidth(3.51)+.028),3.51,z+.043);
      wire(a,m,.036,0x335191,.039);wire(m,d,.036,0x335191,.039);
    }
    for(const y of [3.338,3.645]) {
      const x=s*(sideWidth(y)+.026);
      wire(new V(x,y,y<3.4?2.77:3.06),new V(x,y,4.38),.041,RAPIT_BLUE);
    }
    // Faint service-panel seam under the short inlet, following the curved side.
    const seam=(y:number,z:number)=>new V(s*(sideWidth(y)+.003),y,z);
    stroke(t=>seam(3.336-.355*t,4.372-.146*t*t),8,.009,0x0f2659);
    stroke(t=>seam(2.981+.108*t,4.226-1.599*t),12,.007,0x153475);
  }
  const front=head?4.25:pan?hz-5:.55,back=head?2*hz-.64:pan?hz+5:2*hz-.55;
  const mid=(front+back)/2,len=back-front;
  // Sloping end caps meet the roof well ahead of the passenger window row.
  const deck=[[0,4.034],[.58,4.015],[.74,3.964],[.86,3.88],[.98,3.68],[1.08,3.624]];
  const zs=[front,front+.08,front+.23,back-.22,back-.07,back];
  for(const s of [-1,1]){
    patch(s,5,5,(t,v)=>{
      const [x,y]=deck[Math.round(v*5)],idx=Math.round(t*5);
      return new V(s*x, y-[.21,.091,0,0,.091,.21][idx]*(1-v),zs[idx]);
    },RAPIT_BLUE);
    const x=s*1.034;
    block(new V(x,3.661,mid),.026,.048,len,0x0c1741);
    for(let j=0;j<len-1;j+=1.34) {
      const center=front+.67+j;
      wire(new V(s*.848,3.881,center-.46),new V(s*1.006,3.664,center-.46),.011,0x101f4d);
      if(j>2.75&&j<len-4.2&&Math.round(j/1.34)%4!==0)continue;
      block(new V(s*.944,3.777,center),.022,.129,.59,0x0b1946,s*.52);
      for(let k=0;k<3;k++)block(new V(s*(.974-.019*k),3.745+.032*k,center),.014,.01,.564,0x364b86,s*.52);
    }
  }
}
